from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response

from .models import RFQ, ActivityLog
from .serializers import (
    RFQListSerializer,
    RFQDetailSerializer,
    RFQCreateSerializer,
    QuoteCreateSerializer,
    QuoteSerializer,
    ActivityLogSerializer
)
from .services import process_quote_submission, calculate_carrier_rankings


class HealthCheckView(APIView):
    def get(self, request):
        return Response({
            "status": "ok",
            "framework": "Django + DRF",
            "timestamp": timezone.now().isoformat()
        })


class RFQListCreateView(APIView):
    """
    GET /api/rfqs: List all British Auctions with current lowest bid and status.
    POST /api/rfqs: Create a new British Auction RFQ.
    """
    def get(self, request):
        status_filter = request.query_params.get('status_filter')
        rfqs = RFQ.objects.all().prefetch_related('quotes', 'activity_logs')

        if status_filter:
            rfqs = [r for r in rfqs if r.current_status.lower() == status_filter.lower()]

        serializer = RFQListSerializer(rfqs, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = RFQCreateSerializer(data=request.data)
        if serializer.is_valid():
            rfq = serializer.save(original_bid_close_time=serializer.validated_data['bid_close_time'])

            # Log creation
            ActivityLog.objects.create(
                rfq=rfq,
                event_type=ActivityLog.EventType.RFQ_CREATED,
                title="RFQ Created",
                details=(
                    f"RFQ '{rfq.reference_id}' published with British Auction rules: "
                    f"Trigger Window={rfq.trigger_window_minutes}m, "
                    f"Extension={rfq.extension_duration_minutes}m, "
                    f"Trigger Rule={rfq.trigger_type}."
                )
            )

            detail_serializer = RFQDetailSerializer(rfq)
            return Response(detail_serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class RFQDetailView(APIView):
    """
    GET /api/rfqs/{id}: Auction Details Page.
    Returns supplier ranking (L1, L2...), quote details, config, and activity log.
    """
    def get(self, request, rfq_id):
        rfq = get_object_or_404(RFQ.objects.prefetch_related('quotes', 'activity_logs'), id=rfq_id)
        serializer = RFQDetailSerializer(rfq)
        return Response(serializer.data)


class QuoteCreateView(APIView):
    """
    POST /api/rfqs/{id}/quotes: Carrier submits a quote.
    Evaluates British Auction trigger rules and applies dynamic extensions if conditions met.
    """
    def post(self, request, rfq_id):
        rfq = get_object_or_404(RFQ, id=rfq_id)
        serializer = QuoteCreateSerializer(data=request.data)

        if serializer.is_valid():
            try:
                quote, extended, reason = process_quote_submission(
                    rfq_id=rfq.id,
                    carrier_name=serializer.validated_data['carrier_name'],
                    freight_charges=serializer.validated_data['freight_charges'],
                    origin_charges=serializer.validated_data['origin_charges'],
                    destination_charges=serializer.validated_data['destination_charges'],
                    transit_time=serializer.validated_data['transit_time'],
                    quote_validity=serializer.validated_data['quote_validity']
                )

                rankings = calculate_carrier_rankings(rfq)
                quote_serializer = QuoteSerializer(quote, context={'rankings': rankings})
                return Response(quote_serializer.data, status=status.HTTP_201_CREATED)

            except Exception as e:
                return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ActivityLogListView(APIView):
    """
    GET /api/rfqs/{id}/activity: Fetch the audit log of bids and time extensions.
    """
    def get(self, request, rfq_id):
        rfq = get_object_or_404(RFQ, id=rfq_id)
        logs = rfq.activity_logs.all().order_by('-created_at')
        serializer = ActivityLogSerializer(logs, many=True)
        return Response(serializer.data)
