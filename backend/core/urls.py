import os
from django.contrib import admin
from django.urls import path, include
from django.http import HttpResponse, FileResponse
from django.conf import settings

def serve_spa(request):
    index_path = os.path.join(settings.BASE_DIR, 'static', 'index.html')
    if os.path.exists(index_path):
        return FileResponse(open(index_path, 'rb'), content_type='text/html')
    return HttpResponse("GoComet British Auction System - Django Backend Running")

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('auctions.urls')),
    path('', serve_spa, name='spa-home'),
]
