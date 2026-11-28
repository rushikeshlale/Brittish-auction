from django.contrib import admin
from .models import RFQ, Quote, ActivityLog


class QuoteInline(admin.TabularInline):
    model = Quote
    extra = 0
    readonly_fields = ['total_amount', 'submitted_at']


class ActivityLogInline(admin.TabularInline):
    model = ActivityLog
    extra = 0
    readonly_fields = ['event_type', 'title', 'details', 'created_at']


@admin.register(RFQ)
class RFQAdmin(admin.ModelAdmin):
    list_display = [
        'reference_id', 'title', 'current_status', 'bid_close_time',
        'forced_bid_close_time', 'trigger_type', 'created_at'
    ]
    list_filter = ['trigger_type', 'created_at']
    search_fields = ['reference_id', 'title']
    inlines = [QuoteInline, ActivityLogInline]


@admin.register(Quote)
class QuoteAdmin(admin.ModelAdmin):
    list_display = [
        'carrier_name', 'rfq', 'total_amount', 'transit_time',
        'quote_validity', 'submitted_at'
    ]
    list_filter = ['submitted_at']
    search_fields = ['carrier_name', 'rfq__reference_id']


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):
    list_display = ['rfq', 'event_type', 'title', 'created_at']
    list_filter = ['event_type', 'created_at']
    search_fields = ['rfq__reference_id', 'title', 'details']
