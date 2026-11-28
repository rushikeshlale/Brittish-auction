from datetime import timedelta
from typing import Dict, Tuple, Optional
from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import RFQ, Quote, ActivityLog, RFQStatus, TriggerType


def calculate_carrier_rankings(rfq: RFQ) -> Dict[str, str]:
    """
    Computes L1, L2, L3... rankings for carriers on an RFQ.
    In logistics procurement reverse auctions:
    - Lowest price = L1 (winning bidder).
    - If a carrier submitted multiple bids, their lowest quote defines their standing.
    """
    quotes = rfq.quotes.all().order_by('total_amount', 'submitted_at')
    best_by_carrier: Dict[str, Decimal] = {}

    for q in quotes:
        carrier = q.carrier_name
        amt = q.total_amount
        if carrier not in best_by_carrier or amt < best_by_carrier[carrier]:
            best_by_carrier[carrier] = amt

    sorted_carriers = sorted(best_by_carrier.items(), key=lambda item: item[1])
    return {carrier: f"L{idx + 1}" for idx, (carrier, _) in enumerate(sorted_carriers)}


def process_quote_submission(
    rfq_id: str,
    carrier_name: str,
    freight_charges: Decimal,
    origin_charges: Decimal,
    destination_charges: Decimal,
    transit_time: str,
    quote_validity,
    current_time: Optional[timezone.datetime] = None
) -> Tuple[Quote, bool, str]:
    """
    Thread-safe quote submission engine using atomic transactions and row-level locking.
    Evaluates British Auction dynamic extension rules:
    - 6.1 Trigger Window (X Minutes before close)
    - 6.2 Extension Duration (Y Minutes)
    - 6.3 Extension Trigger conditions (BID_RECEIVED, ANY_RANK_CHANGE, L1_RANK_CHANGE)
    - 7. Forced Close Ceiling (Never exceed forced_bid_close_time)
    """
    now = current_time or timezone.now()
    total_amount = round(Decimal(freight_charges) + Decimal(origin_charges) + Decimal(destination_charges), 2)

    with transaction.atomic():
        # Lock RFQ row for update to prevent concurrent race condition collisions
        rfq = RFQ.objects.select_for_update().get(id=rfq_id)

        # 1. State Validation
        if now < rfq.bid_start_time:
            raise ValidationError("Bidding has not started yet for this RFQ.")
        if now >= rfq.forced_bid_close_time:
            raise ValidationError("Cannot submit quote. Auction is Force Closed.")
        if now >= rfq.bid_close_time:
            raise ValidationError("Cannot submit quote. Auction is Closed.")

        # 2. Check Trigger Window
        trigger_window = timedelta(minutes=rfq.trigger_window_minutes)
        extension_duration = timedelta(minutes=rfq.extension_duration_minutes)
        window_start = rfq.bid_close_time - trigger_window

        in_window = (window_start <= now < rfq.bid_close_time)

        should_extend = False
        extension_reason = ""

        if in_window:
            existing_quotes = list(rfq.quotes.all())
            prev_ranks = calculate_carrier_rankings(rfq)

            if rfq.trigger_type == TriggerType.BID_RECEIVED:
                should_extend = True
                extension_reason = (
                    f"New bid received from '{carrier_name}' (${total_amount:,.2f}) "
                    f"within the {rfq.trigger_window_minutes}-minute trigger window."
                )

            elif rfq.trigger_type == TriggerType.ANY_RANK_CHANGE:
                # Compare ranks before and after
                old_rank = prev_ranks.get(carrier_name, "Unranked")

                # Hypothetical new best for this carrier
                current_best = min(
                    [q.total_amount for q in existing_quotes if q.carrier_name == carrier_name],
                    default=Decimal('Infinity')
                )
                hypo_best = min(current_best, total_amount)

                # Recompute hypothetical ranking map
                temp_map = {c: amt for c, amt in prev_ranks.items()}
                # Map all bests
                all_bests: Dict[str, Decimal] = {}
                for q in existing_quotes:
                    c = q.carrier_name
                    if c not in all_bests or q.total_amount < all_bests[c]:
                        all_bests[c] = q.total_amount
                all_bests[carrier_name] = min(all_bests.get(carrier_name, Decimal('Infinity')), total_amount)
                
                sorted_hypo = sorted(all_bests.items(), key=lambda x: x[1])
                new_ranks = {c: f"L{idx + 1}" for idx, (c, _) in enumerate(sorted_hypo)}
                curr_rank = new_ranks.get(carrier_name)

                if old_rank != curr_rank:
                    should_extend = True
                    extension_reason = (
                        f"Supplier rank change detected: '{carrier_name}' moved from {old_rank} to {curr_rank} "
                        f"within the {rfq.trigger_window_minutes}-minute trigger window."
                    )

            elif rfq.trigger_type == TriggerType.L1_RANK_CHANGE:
                prev_lowest = min([q.total_amount for q in existing_quotes], default=None)
                if prev_lowest is None or total_amount < prev_lowest:
                    should_extend = True
                    extension_reason = (
                        f"Lowest Bidder (L1) changed! Carrier '{carrier_name}' offered new winning price "
                        f"${total_amount:,.2f} within the {rfq.trigger_window_minutes}-minute trigger window."
                    )

        # 3. Apply Extension if triggered (Clamped to Forced Close Time)
        if should_extend:
            candidate_close = rfq.bid_close_time + extension_duration
            if candidate_close > rfq.forced_bid_close_time:
                rfq.bid_close_time = rfq.forced_bid_close_time
                note = f"Extended to Forced Close Time limit ({rfq.forced_bid_close_time.strftime('%Y-%m-%d %H:%M:%S UTC')}). Hard ceiling reached."
                log_title = "Auction Extended to Forced Close Ceiling"
            else:
                rfq.bid_close_time = candidate_close
                note = f"Extended by {rfq.extension_duration_minutes} minutes to {candidate_close.strftime('%Y-%m-%d %H:%M:%S UTC')}."
                log_title = "Auction Time Extended"

            rfq.save(update_fields=['bid_close_time', 'updated_at'])

            ActivityLog.objects.create(
                rfq=rfq,
                event_type=ActivityLog.EventType.AUCTION_EXTENDED,
                title=log_title,
                details=f"{extension_reason} {note}",
            )

        # 4. Save Quote
        quote = Quote.objects.create(
            rfq=rfq,
            carrier_name=carrier_name,
            freight_charges=freight_charges,
            origin_charges=origin_charges,
            destination_charges=destination_charges,
            total_amount=total_amount,
            transit_time=transit_time,
            quote_validity=quote_validity
        )

        # 5. Log Quote Submission
        ActivityLog.objects.create(
            rfq=rfq,
            event_type=ActivityLog.EventType.BID_SUBMITTED,
            title=f"Quote Submitted: {carrier_name}",
            details=(
                f"Carrier '{carrier_name}' submitted quote of ${total_amount:,.2f} "
                f"(Freight: ${freight_charges:,.2f}, Origin: ${origin_charges:,.2f}, "
                f"Dest: ${destination_charges:,.2f}, Transit: {transit_time})."
            )
        )

        return quote, should_extend, extension_reason
