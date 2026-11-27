from django.urls import path
from Client.views.tools import ImageConvert
urlpatterns = [
    path("convert-image", ImageConvert.as_view(), name="tools-image-convert"),
]