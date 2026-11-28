from django.urls import path
from .views import (
    HealthCheckView,
    RFQListCreateView,
    RFQDetailView,
    QuoteCreateView,
    ActivityLogListView
)

urlpatterns = [
    path('health', HealthCheckView.as_view(), name='health'),
    path('rfqs', RFQListCreateView.as_view(), name='rfq-list-create'),
    path('rfqs/<uuid:rfq_id>', RFQDetailView.as_view(), name='rfq-detail'),
    path('rfqs/<uuid:rfq_id>/quotes', QuoteCreateView.as_view(), name='quote-create'),
    path('rfqs/<uuid:rfq_id>/activity', ActivityLogListView.as_view(), name='rfq-activity'),
]
