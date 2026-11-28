from datetime import timedelta
from decimal import Decimal
from django.test import TestCase
from django.utils import timezone
from django.core.exceptions import ValidationError
from rest_framework.exceptions import ValidationError as DRFValidationError

from .models import RFQ, Quote, ActivityLog, TriggerType
from .services import process_quote_submission


class BritishAuctionTestCase(TestCase):

    def test_validation_forced_close_must_be_greater_than_bid_close(self):
        """Rule 7: Forced Bid Close Time must always be greater than Bid Close Time upon creation."""
        now = timezone.now()
        data = {
            "reference_id": "RFQ-TEST-VAL",
            "title": "Validation Test RFQ",
            "bid_start_time": now,
            "bid_close_time": now + timedelta(hours=2),
            "forced_bid_close_time": now + timedelta(hours=1),  # Invalid: earlier than close!
            "pickup_service_date": (now + timedelta(days=5)).date(),
            "trigger_window_minutes": 10,
            "extension_duration_minutes": 5,
            "trigger_type": TriggerType.BID_RECEIVED
        }
        from .serializers import RFQCreateSerializer
        serializer = RFQCreateSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn('forced_bid_close_time', serializer.errors)

    def test_extension_rule_bid_received(self):
        """Rule 6.3a: Any bid placed in the trigger window causes extension."""
        now = timezone.now()
        # RFQ close is in 6 mins, window is 10 mins -> current time is inside trigger window!
        rfq = RFQ.objects.create(
            reference_id="RFQ-TEST-A",
            title="Rule A Test",
            bid_start_time=now - timedelta(minutes=20),
            bid_close_time=now + timedelta(minutes=6),
            original_bid_close_time=now + timedelta(minutes=6),
            forced_bid_close_time=now + timedelta(minutes=30),
            pickup_service_date=(now + timedelta(days=3)).date(),
            trigger_window_minutes=10,
            extension_duration_minutes=5,
            trigger_type=TriggerType.BID_RECEIVED
        )

        initial_close = rfq.bid_close_time
        quote, extended, reason = process_quote_submission(
            rfq_id=rfq.id,
            carrier_name="Oceanic Logistics",
            freight_charges=Decimal('1000.00'),
            origin_charges=Decimal('100.00'),
            destination_charges=Decimal('100.00'),
            transit_time="4 Days",
            quote_validity=(now + timedelta(days=7)).date(),
            current_time=now
        )

        self.assertTrue(extended)
        rfq.refresh_from_db()
        self.assertEqual(rfq.bid_close_time, initial_close + timedelta(minutes=5))
        self.assertTrue(rfq.activity_logs.filter(event_type=ActivityLog.EventType.AUCTION_EXTENDED).exists())

    def test_extension_rule_any_rank_change(self):
        """Rule 6.3b: Extension occurs when any supplier ranking changes in window."""
        now = timezone.now()
        rfq = RFQ.objects.create(
            reference_id="RFQ-TEST-B",
            title="Rule B Test",
            bid_start_time=now - timedelta(minutes=30),
            bid_close_time=now + timedelta(minutes=5),
            original_bid_close_time=now + timedelta(minutes=5),
            forced_bid_close_time=now + timedelta(minutes=30),
            pickup_service_date=(now + timedelta(days=3)).date(),
            trigger_window_minutes=10,
            extension_duration_minutes=5,
            trigger_type=TriggerType.ANY_RANK_CHANGE
        )

        # Pre-existing quotes from 20 mins ago (outside trigger window)
        past_time = now - timedelta(minutes=20)
        Quote.objects.create(
            rfq=rfq, carrier_name="Carrier 1",
            freight_charges=Decimal('800'), origin_charges=Decimal('100'), destination_charges=Decimal('100'),
            total_amount=Decimal('1000.00'), transit_time="3 Days", quote_validity=(now + timedelta(days=7)).date()
        )
        Quote.objects.create(
            rfq=rfq, carrier_name="Carrier 2",
            freight_charges=Decimal('1300'), origin_charges=Decimal('100'), destination_charges=Decimal('100'),
            total_amount=Decimal('1500.00'), transit_time="3 Days", quote_validity=(now + timedelta(days=7)).date()
        )

        # Carrier 2 bids $1400 (still L2, rank did NOT change)
        _, ext1, _ = process_quote_submission(
            rfq_id=rfq.id, carrier_name="Carrier 2",
            freight_charges=Decimal('1200'), origin_charges=Decimal('100'), destination_charges=Decimal('100'),
            transit_time="3 Days", quote_validity=(now + timedelta(days=7)).date(), current_time=now
        )
        self.assertFalse(ext1, "Same rank should not trigger extension under ANY_RANK_CHANGE")

        # Carrier 2 bids $900 (beats Carrier 1, moves from L2 to L1 -> rank changed!)
        _, ext2, _ = process_quote_submission(
            rfq_id=rfq.id, carrier_name="Carrier 2",
            freight_charges=Decimal('700'), origin_charges=Decimal('100'), destination_charges=Decimal('100'),
            transit_time="3 Days", quote_validity=(now + timedelta(days=7)).date(), current_time=now
        )
        self.assertTrue(ext2, "Rank change must trigger extension")

    def test_extension_rule_l1_rank_change(self):
        """Rule 6.3c: Extension only occurs when lowest bidder (L1) changes."""
        now = timezone.now()
        rfq = RFQ.objects.create(
            reference_id="RFQ-TEST-C",
            title="Rule C Test",
            bid_start_time=now - timedelta(minutes=30),
            bid_close_time=now + timedelta(minutes=5),
            original_bid_close_time=now + timedelta(minutes=5),
            forced_bid_close_time=now + timedelta(minutes=30),
            pickup_service_date=(now + timedelta(days=3)).date(),
            trigger_window_minutes=10,
            extension_duration_minutes=5,
            trigger_type=TriggerType.L1_RANK_CHANGE
        )

        # Existing L1 quote at $1500
        Quote.objects.create(
            rfq=rfq, carrier_name="Carrier A",
            freight_charges=Decimal('1300'), origin_charges=Decimal('100'), destination_charges=Decimal('100'),
            total_amount=Decimal('1500.00'), transit_time="3 Days", quote_validity=(now + timedelta(days=7)).date()
        )

        # Carrier B bids higher at $1800 (does not beat L1)
        _, ext1, _ = process_quote_submission(
            rfq_id=rfq.id, carrier_name="Carrier B",
            freight_charges=Decimal('1600'), origin_charges=Decimal('100'), destination_charges=Decimal('100'),
            transit_time="3 Days", quote_validity=(now + timedelta(days=7)).date(), current_time=now
        )
        self.assertFalse(ext1, "Higher bid should not trigger L1 extension")

        # Carrier C bids lower at $1200 (beats L1)
        _, ext2, _ = process_quote_submission(
            rfq_id=rfq.id, carrier_name="Carrier C",
            freight_charges=Decimal('1000'), origin_charges=Decimal('100'), destination_charges=Decimal('100'),
            transit_time="3 Days", quote_validity=(now + timedelta(days=7)).date(), current_time=now
        )
        self.assertTrue(ext2, "Bid beating L1 must trigger extension")

    def test_forced_close_ceiling_capping(self):
        """Rule 7: Auction extensions must NEVER exceed the Forced Bid Close Time."""
        now = timezone.now()
        # Close is in +2 mins, forced close is in +3 mins. Extension is 10 mins.
        # Candidate close would be +12 mins. Must be strictly clamped at forced close (+3 mins)!
        rfq = RFQ.objects.create(
            reference_id="RFQ-TEST-CAP",
            title="Cap Ceiling Test",
            bid_start_time=now - timedelta(minutes=20),
            bid_close_time=now + timedelta(minutes=2),
            original_bid_close_time=now + timedelta(minutes=2),
            forced_bid_close_time=now + timedelta(minutes=3),
            pickup_service_date=(now + timedelta(days=3)).date(),
            trigger_window_minutes=10,
            extension_duration_minutes=10,
            trigger_type=TriggerType.BID_RECEIVED
        )

        process_quote_submission(
            rfq_id=rfq.id,
            carrier_name="Swift Freight",
            freight_charges=Decimal('800'),
            origin_charges=Decimal('100'),
            destination_charges=Decimal('100'),
            transit_time="2 Days",
            quote_validity=(now + timedelta(days=7)).date(),
            current_time=now
        )

        rfq.refresh_from_db()
        self.assertEqual(rfq.bid_close_time, rfq.forced_bid_close_time)

    def test_reject_bid_on_closed_auction(self):
        """Bids must be rejected if auction has closed."""
        now = timezone.now()
        rfq = RFQ.objects.create(
            reference_id="RFQ-TEST-CLOSED",
            title="Closed RFQ Test",
            bid_start_time=now - timedelta(hours=5),
            bid_close_time=now - timedelta(hours=1),
            original_bid_close_time=now - timedelta(hours=1),
            forced_bid_close_time=now - timedelta(minutes=30),
            pickup_service_date=(now + timedelta(days=3)).date(),
            trigger_window_minutes=10,
            extension_duration_minutes=5,
            trigger_type=TriggerType.BID_RECEIVED
        )

        with self.assertRaises(DRFValidationError):
            process_quote_submission(
                rfq_id=rfq.id,
                carrier_name="Late Logistics",
                freight_charges=Decimal('500'),
                origin_charges=Decimal('50'),
                destination_charges=Decimal('50'),
                transit_time="1 Day",
                quote_validity=(now + timedelta(days=7)).date(),
                current_time=now
            )
