"""The no-sign-in demo's endpoints (apps.qa.demo). 404 where the demo is off."""

from drf_spectacular.utils import extend_schema
from rest_framework import exceptions, serializers
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from apps.accounts.serializers import ExchangeResponseSerializer
from apps.accounts.services.auth import issue_tokens
from apps.accounts.views import sign_in_body
from apps.common.serializers import ErrorSerializer
from apps.qa import demo


class DemoStartThrottle(SimpleRateThrottle):
    """Per IP: each start builds a world of people, gigs and bookings."""

    scope = "demo_start"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class DemoStartSerializer(serializers.Serializer):
    side = serializers.ChoiceField(
        choices=demo.SIDES, help_text="Which side to start on: the host or the traveller."
    )


class DemoEnded(exceptions.PermissionDenied):
    default_detail = "This demo has ended. Start a new one."
    default_code = "demo_ended"


def _require_enabled() -> None:
    if not demo.demo_enabled():
        raise exceptions.NotFound("The demo isn't available here.")


class DemoStartView(APIView):
    authentication_classes: list = []
    permission_classes = [AllowAny]
    throttle_classes = [DemoStartThrottle]

    @extend_schema(
        operation_id="demo_start",
        summary="Start a demo: a private sample host and traveller, no sign-in",
        description=(
            "Test environments only (404 elsewhere). Builds a private world (a host with a "
            "property and gigs, a traveller with applications and bookings, a few sample "
            "applicants) and signs in as the chosen side. Demo accounts get no email, SMS "
            "or push, sign agreements with consent alone, and stop working after 24 hours."
        ),
        tags=["demo"],
        request=DemoStartSerializer,
        responses={
            201: ExchangeResponseSerializer,
            400: ErrorSerializer,
            404: ErrorSerializer,
            429: ErrorSerializer,
        },
    )
    def post(self, request: Request) -> Response:
        _require_enabled()
        serializer = DemoStartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = demo.start(serializer.validated_data["side"])
        return Response(sign_in_body(issue_tokens(user, created=True)), status=201)


class DemoSwitchView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        operation_id="demo_switch",
        summary="Switch a demo to its other side (host to traveller, or back)",
        description="Signs in as the same demo world's other person. Demo accounts only.",
        tags=["demo"],
        request=None,
        responses={
            200: ExchangeResponseSerializer,
            401: ErrorSerializer,
            403: ErrorSerializer,
            404: ErrorSerializer,
        },
    )
    def post(self, request: Request) -> Response:
        _require_enabled()
        try:
            partner = demo.other_side(request.user)
        except demo.DemoUnavailable as exc:
            raise DemoEnded(str(exc)) from exc
        return Response(sign_in_body(issue_tokens(partner)))
