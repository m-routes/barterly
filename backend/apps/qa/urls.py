from django.urls import path

from apps.qa.views import DemoStartView, DemoSwitchView

app_name = "qa"

urlpatterns = [
    path("demo/start/", DemoStartView.as_view(), name="demo-start"),
    path("demo/switch/", DemoSwitchView.as_view(), name="demo-switch"),
]
