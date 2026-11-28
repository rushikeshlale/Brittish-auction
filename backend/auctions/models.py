import uuid
from django.db import models
from django.core.exceptions import ValidationError
from django.utils import timezone


class TriggerType(models.TextChoices):
    BID_RECEIVED = 'BID_RECEIVED', 'Bid Received in Last X Minutes'
    ANY_RANK_CHANGE = 'ANY_RANK_CHANGE', 'Any Supplier Rank Change in Last X Minutes'
    L1_RANK_CHANGE = 'L1_RANK_CHANGE', 'Lowest Bidder (L1) Rank Change in Last X Minutes'


class RFQStatus(models.TextChoices):
    UPCOMING = 'UPCOMING', 'Upcoming'
    ACTIVE = 'ACTIVE', 'Active'
    CLOSED = 'CLOSED', 'Closed'
    FORCE_CLOSED = 'FORCE_CLOSED', 'Force Closed'


class RFQ(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference_id = models.CharField(max_length=50, unique=True, db_index=True)
    title = models.CharField(max_length=150)
    bid_start_time = models.DateTimeField()
    bid_close_time = models.DateTimeField(db_index=True)
    original_bid_close_time = models.DateTimeField()
    forced_bid_close_time = models.DateTimeField(db_index=True)
    pickup_service_date = models.DateField()

    # British Auction Configuration
    trigger_window_minutes = models.PositiveIntegerField(default=10)
    extension_duration_minutes = models.PositiveIntegerField(default=5)
    trigger_type = models.CharField(
        max_length=30,
        choices=TriggerType.choices,
        default=TriggerType.BID_RECEIVED
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['bid_close_time', 'forced_bid_close_time']),
        ]

    def clean(self):
        super().clean()
        if self.bid_close_time and self.bid_start_time and self.bid_close_time <= self.bid_start_time:
            raise ValidationError({'bid_close_time': 'Bid Close Time must be strictly after Bid Start Time.'})
        if self.forced_bid_close_time and self.bid_close_time and self.bid_close_time > self.forced_bid_close_time:
            raise ValidationError({'forced_bid_close_time': 'Rule 7: Auction extensions must never exceed Forced Bid Close Time.'})

    def save(self, *args, **kwargs):
        if not self.original_bid_close_time and self.bid_close_time:
            self.original_bid_close_time = self.bid_close_time
        self.full_clean()
        super().save(*args, **kwargs)

    @property
    def current_status(self) -> str:
        now = timezone.now()
        if now < self.bid_start_time:
            return RFQStatus.UPCOMING
        if now >= self.forced_bid_close_time:
            return RFQStatus.FORCE_CLOSED
        if now >= self.bid_close_time:
            return RFQStatus.CLOSED
        return RFQStatus.ACTIVE

    def __str__(self):
        return f"{self.reference_id} - {self.title}"


class Quote(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rfq = models.ForeignKey(RFQ, on_delete=models.CASCADE, related_name='quotes')
    carrier_name = models.CharField(max_length=100, db_index=True)
    freight_charges = models.DecimalField(max_digits=12, decimal_places=2)
    origin_charges = models.DecimalField(max_digits=12, decimal_places=2)
    destination_charges = models.DecimalField(max_digits=12, decimal_places=2)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, db_index=True)
    transit_time = models.CharField(max_length=50)
    quote_validity = models.DateField()
    submitted_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['total_amount', 'submitted_at']
        indexes = [
            models.Index(fields=['rfq', 'total_amount']),
        ]

    def save(self, *args, **kwargs):
        self.total_amount = round(self.freight_charges + self.origin_charges + self.destination_charges, 2)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.carrier_name} - ${self.total_amount} ({self.rfq.reference_id})"


class ActivityLog(models.Model):
    class EventType(models.TextChoices):
        RFQ_CREATED = 'RFQ_CREATED', 'RFQ Created'
        BID_SUBMITTED = 'BID_SUBMITTED', 'Bid Submitted'
        AUCTION_EXTENDED = 'AUCTION_EXTENDED', 'Auction Extended'
        AUCTION_CLOSED = 'AUCTION_CLOSED', 'Auction Closed'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rfq = models.ForeignKey(RFQ, on_delete=models.CASCADE, related_name='activity_logs')
    event_type = models.CharField(max_length=30, choices=EventType.choices)
    title = models.CharField(max_length=150)
    details = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.event_type}] {self.title} ({self.created_at})"
