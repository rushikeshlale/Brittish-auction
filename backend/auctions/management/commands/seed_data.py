from datetime import timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.utils import timezone
from auctions.models import RFQ, Quote, ActivityLog, TriggerType

class Command(BaseCommand):
    help = "Seeds the database with realistic British Auction RFQ demo data"

    def handle(self, *args, **options):
        self.stdout.write("Seeding British Auction data...")

        ActivityLog.objects.all().delete()
        Quote.objects.all().delete()
        RFQ.objects.all().delete()

        now = timezone.now()

        # 1. Active British Auction (currently within trigger window so reviewer can test extension immediately!)
        # Start: 25 mins ago, Close: in 7 mins, Forced Close: in 30 mins, Window: 10 mins, Extension: 5 mins
        rfq1 = RFQ.objects.create(
            reference_id="RFQ-2026-MUM-DXB",
            title="40ft HC Container - Mumbai (INBOM) to Dubai (AEDXB)",
            bid_start_time=now - timedelta(minutes=23),
            bid_close_time=now + timedelta(minutes=7),
            original_bid_close_time=now + timedelta(minutes=7),
            forced_bid_close_time=now + timedelta(minutes=30),
            pickup_service_date=(now + timedelta(days=5)).date(),
            trigger_window_minutes=10,
            extension_duration_minutes=5,
            trigger_type=TriggerType.L1_RANK_CHANGE
        )

        ActivityLog.objects.create(
            rfq=rfq1,
            event_type=ActivityLog.EventType.RFQ_CREATED,
            title="RFQ Published",
            details="RFQ published with British Auction rules: Trigger Window=10m, Extension=5m, Rule=Lowest Bidder (L1) Change."
        )

        Quote.objects.create(
            rfq=rfq1,
            carrier_name="Maersk Line",
            freight_charges=Decimal('1400.00'),
            origin_charges=Decimal('150.00'),
            destination_charges=Decimal('180.00'),
            transit_time="4 Days",
            quote_validity=(now + timedelta(days=10)).date()
        )
        ActivityLog.objects.create(
            rfq=rfq1,
            event_type=ActivityLog.EventType.BID_SUBMITTED,
            title="Quote Submitted: Maersk Line",
            details="Maersk Line submitted initial quote of $1,730.00."
        )

        Quote.objects.create(
            rfq=rfq1,
            carrier_name="Hapag-Lloyd",
            freight_charges=Decimal('1320.00'),
            origin_charges=Decimal('140.00'),
            destination_charges=Decimal('160.00'),
            transit_time="3 Days",
            quote_validity=(now + timedelta(days=12)).date()
        )
        ActivityLog.objects.create(
            rfq=rfq1,
            event_type=ActivityLog.EventType.BID_SUBMITTED,
            title="Quote Submitted: Hapag-Lloyd",
            details="Hapag-Lloyd submitted competitive quote of $1,620.00 (New L1)."
        )

        # 2. Another Active RFQ with ANY_BID trigger rule
        rfq2 = RFQ.objects.create(
            reference_id="RFQ-2026-SHA-RTM",
            title="2x 20ft Standard Containers - Shanghai (CNSHA) to Rotterdam (NLRTM)",
            bid_start_time=now - timedelta(minutes=45),
            bid_close_time=now + timedelta(minutes=18),
            original_bid_close_time=now + timedelta(minutes=18),
            forced_bid_close_time=now + timedelta(minutes=60),
            pickup_service_date=(now + timedelta(days=7)).date(),
            trigger_window_minutes=15,
            extension_duration_minutes=8,
            trigger_type=TriggerType.BID_RECEIVED
        )
        ActivityLog.objects.create(
            rfq=rfq2,
            event_type=ActivityLog.EventType.RFQ_CREATED,
            title="RFQ Published",
            details="RFQ published with Any Bid trigger rule (Window: 15m, Ext: 8m)."
        )
        Quote.objects.create(
            rfq=rfq2,
            carrier_name="MSC Mediterranean",
            freight_charges=Decimal('2800.00'),
            origin_charges=Decimal('250.00'),
            destination_charges=Decimal('310.00'),
            transit_time="22 Days",
            quote_validity=(now + timedelta(days=15)).date()
        )

        # 3. Closed RFQ (completed auction)
        rfq3 = RFQ.objects.create(
            reference_id="RFQ-2026-DEL-SIN",
            title="Air Cargo 1200kg Pharma Shipment - Delhi (DEL) to Singapore (SIN)",
            bid_start_time=now - timedelta(days=2),
            bid_close_time=now - timedelta(hours=4),
            original_bid_close_time=now - timedelta(hours=4),
            forced_bid_close_time=now - timedelta(hours=2),
            pickup_service_date=(now + timedelta(days=2)).date(),
            trigger_window_minutes=10,
            extension_duration_minutes=5,
            trigger_type=TriggerType.ANY_RANK_CHANGE
        )
        Quote.objects.create(
            rfq=rfq3,
            carrier_name="Singapore Airlines Cargo",
            freight_charges=Decimal('4200.00'),
            origin_charges=Decimal('300.00'),
            destination_charges=Decimal('250.00'),
            transit_time="1 Day",
            quote_validity=(now + timedelta(days=5)).date()
        )
        Quote.objects.create(
            rfq=rfq3,
            carrier_name="Emirates SkyCargo",
            freight_charges=Decimal('3900.00'),
            origin_charges=Decimal('280.00'),
            destination_charges=Decimal('220.00'),
            transit_time="2 Days",
            quote_validity=(now + timedelta(days=5)).date()
        )
        ActivityLog.objects.create(
            rfq=rfq3,
            event_type=ActivityLog.EventType.AUCTION_CLOSED,
            title="Auction Closed",
            details="Auction closed normally at scheduled close time."
        )

        self.stdout.write(self.style.SUCCESS("Demo data seeded successfully with 3 RFQs!"))
