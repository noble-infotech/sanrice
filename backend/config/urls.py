from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from core.views import health, site_settings
from enquiries.views import EnquiryCreateView
from products.views import BrandViewSet, ProductViewSet

router = DefaultRouter()
router.register("brands", BrandViewSet, basename="brand")
router.register("products", ProductViewSet, basename="product")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(router.urls)),
    path("api/enquiries/", EnquiryCreateView.as_view(), name="enquiry-create"),
    path("api/settings/", site_settings, name="site-settings"),
    path("api/health/", health, name="health"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# Render has no Nginx, so Django serves the product images itself.
if not settings.DEBUG and getattr(settings, "RENDER_HOST", None):
    from django.urls import re_path
    from django.views.static import serve

    urlpatterns += [re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT})]
