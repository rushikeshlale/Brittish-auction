from rest_framework import serializers
from .models import RFQ, Quote, ActivityLog
from .services import calculate_carrier_rankings


class ActivityLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ActivityLog
        fields = ['id', 'rfq_id', 'event_type', 'title', 'details', 'created_at']


class QuoteSerializer(serializers.ModelSerializer):
    rank = serializers.SerializerMethodField()

    class Meta:
        model = Quote
        fields = [
            'id', 'rfq_id', 'carrier_name', 'freight_charges', 'origin_charges',
            'destination_charges', 'total_amount', 'transit_time', 'quote_validity',
            'submitted_at', 'rank'
        ]

    def get_rank(self, obj):
        rankings = self.context.get('rankings', {})
        return rankings.get(obj.carrier_name)


class QuoteCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Quote
        fields = [
            'carrier_name', 'freight_charges', 'origin_charges',
            'destination_charges', 'transit_time', 'quote_validity'
        ]

    def validate(self, attrs):
        total = attrs.get('freight_charges', 0) + attrs.get('origin_charges', 0) + attrs.get('destination_charges', 0)
        if total <= 0:
            raise serializers.ValidationError("Total calculated quote must be greater than $0.")
        return attrs


class RFQListSerializer(serializers.ModelSerializer):
    status = serializers.CharField(source='current_status', read_only=True)
    current_lowest_bid = serializers.SerializerMethodField()
    lowest_bidder_name = serializers.SerializerMethodField()
    total_bids = serializers.SerializerMethodField()
    extensions_count = serializers.SerializerMethodField()

    class Meta:
        model = RFQ
        fields = [
            'id', 'reference_id', 'title', 'bid_start_time', 'bid_close_time',
            'original_bid_close_time', 'forced_bid_close_time', 'pickup_service_date',
            'trigger_window_minutes', 'extension_duration_minutes', 'trigger_type',
            'status', 'current_lowest_bid', 'lowest_bidder_name', 'total_bids',
            'extensions_count'
        ]

    def get_current_lowest_bid(self, obj):
        lowest = obj.quotes.order_by('total_amount').first()
        return float(lowest.total_amount) if lowest else None

    def get_lowest_bidder_name(self, obj):
        lowest = obj.quotes.order_by('total_amount').first()
        return lowest.carrier_name if lowest else None

    def get_total_bids(self, obj):
        return obj.quotes.count()

    def get_extensions_count(self, obj):
        return obj.activity_logs.filter(event_type=ActivityLog.EventType.AUCTION_EXTENDED).count()


class RFQDetailSerializer(RFQListSerializer):
    quotes = serializers.SerializerMethodField()
    activity_logs = ActivityLogSerializer(many=True, read_only=True)

    class Meta(RFQListSerializer.Meta):
        fields = RFQListSerializer.Meta.fields + ['quotes', 'activity_logs']

    def get_quotes(self, obj):
        rankings = calculate_carrier_rankings(obj)
        quotes_qs = obj.quotes.all().order_by('total_amount', 'submitted_at')
        serializer = QuoteSerializer(quotes_qs, many=True, context={'rankings': rankings})
        return serializer.data


class RFQCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = RFQ
        fields = [
            'reference_id', 'title', 'bid_start_time', 'bid_close_time',
            'forced_bid_close_time', 'pickup_service_date',
            'trigger_window_minutes', 'extension_duration_minutes', 'trigger_type'
        ]

    def validate(self, attrs):
        start = attrs.get('bid_start_time')
        close = attrs.get('bid_close_time')
        forced = attrs.get('forced_bid_close_time')

        if close <= start:
            raise serializers.ValidationError({"bid_close_time": "Bid Close Time must be strictly after Bid Start Time."})

        if forced <= close:
            raise serializers.ValidationError({"forced_bid_close_time": "Rule 7: Forced Bid Close Time must always be greater than Bid Close Time."})

        return attrs
