"""The no-sign-in demo: private worlds, the two sides, and what keeps it contained."""

import datetime

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.qa import demo

pytestmark = pytest.mark.django_db

START = "/api/v1/demo/start/"
SWITCH = "/api/v1/demo/switch/"


@pytest.fixture(autouse=True)
def _demo_on(settings, django_capture_on_commit_callbacks):
    settings.ALLOW_SEED = True
    settings.DEMO_ENABLED = True
    with django_capture_on_commit_callbacks(execute=True):
        yield


def bearer(access: str) -> APIClient:
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return client


def test_a_start_builds_a_private_world_with_both_sides():
    from apps.applications.models import Application
    from apps.bookings.lifecycle import BookingStatus
    from apps.bookings.models import Booking
    from apps.gigs.models import Gig
    from apps.privacy.services.consents import needs_required_consent

    host = demo.start(demo.HOST)
    traveller = demo.other_side(host)

    assert host.phone == demo.demo_phone(1, 0) and host.role == "vendor"
    assert traveller.phone == demo.demo_phone(1, 1) and traveller.role == "talent"
    assert not needs_required_consent(host) and not needs_required_consent(traveller)

    gigs = Gig.objects.filter(vendor=host)
    assert not any("(seed" in g.title for g in gigs)
    open_gig = gigs.get(title="Front desk volunteer")
    assert Application.objects.filter(gig=open_gig).count() == 4
    assert Application.objects.filter(gig=open_gig, talent=traveller).exists()

    statuses = set(Booking.objects.filter(talent=traveller).values_list("status", flat=True))
    assert statuses == {BookingStatus.SIGNING, BookingStatus.COMPLETED}
    today = timezone.localdate()
    hosted = Booking.objects.filter(vendor=host).exclude(talent=traveller)
    assert hosted.filter(start_date=today).exists()  # arriving today
    assert hosted.filter(status=BookingStatus.CHECKED_IN).exists()  # staying now

    # Every person in the world is in the demo range.
    assert all(demo.is_demo_user(b.talent) for b in Booking.objects.filter(vendor=host))


def test_each_start_gets_its_own_world():
    first = demo.start(demo.TRAVELLER)
    second = demo.start(demo.TRAVELLER)
    assert first.phone == demo.demo_phone(1, 1)
    assert second.phone == demo.demo_phone(2, 1)
    assert demo.other_side(second).phone == demo.demo_phone(2, 0)


def test_start_and_switch_over_the_api():
    response = APIClient().post(START, {"side": "traveller"}, format="json")
    assert response.status_code == 201
    body = response.json()
    assert body["user"]["is_demo"] is True
    assert body["user"]["role"] == "talent"
    assert body["profile_complete"] is True and body["needs_role"] is False

    switched = bearer(body["access"]).post(SWITCH)
    assert switched.status_code == 200
    assert switched.json()["user"]["role"] == "vendor"
    assert switched.json()["user"]["is_demo"] is True

    me = bearer(switched.json()["access"]).get("/api/v1/me/")
    assert me.json()["is_demo"] is True


def test_start_rejects_an_unknown_side():
    assert APIClient().post(START, {"side": "admin"}, format="json").status_code == 400


def test_only_demo_people_can_switch():
    from apps.accounts.services.auth import issue_tokens
    from apps.accounts.tests.factories import UserFactory

    real = issue_tokens(UserFactory(role="vendor"))
    response = bearer(real.access).post(SWITCH)
    assert response.status_code == 403
    assert response.json()["code"] == "demo_ended"


def test_the_demo_is_off_where_switched_off(settings):
    settings.DEMO_ENABLED = False
    assert APIClient().post(START, {"side": "host"}, format="json").status_code == 404
    with pytest.raises(demo.DemoUnavailable):
        demo.start(demo.HOST)


def test_a_phone_code_never_signs_in_to_a_demo_number():
    host = demo.start(demo.HOST)
    response = APIClient().post(
        "/api/v1/auth/exchange/", {"id_token": f"fake-otp:{host.phone}"}, format="json"
    )
    assert response.status_code == 403
    assert not User.objects.filter(phone=demo.demo_phone(99, 0)).exists()


def test_expired_worlds_are_switched_off_and_their_gigs_closed():
    from apps.common.models import AuditLog
    from apps.gigs.constants import GigStatus
    from apps.gigs.models import Gig

    host = demo.start(demo.HOST)
    tokens = APIClient().post(START, {"side": "host"}, format="json").json()  # world 2
    later = timezone.now() + demo.DEMO_LIFETIME + datetime.timedelta(minutes=1)

    retired = demo.retire_expired(now=later)

    assert retired == User.objects.filter(phone__startswith=demo.DEMO_PHONE_PREFIX).count()
    assert not User.objects.filter(phone__startswith=demo.DEMO_PHONE_PREFIX, is_active=True)
    assert not Gig.objects.filter(vendor=host, status=GigStatus.LIVE).exists()
    assert Gig.objects.filter(vendor=host, status=GigStatus.CLOSED).exists()
    assert AuditLog.objects.filter(action="demo.retired", object_id=str(host.pk)).exists()
    assert bearer(tokens["access"]).get("/api/v1/me/").status_code == 401


def test_a_fresh_world_is_left_alone():
    demo.start(demo.HOST)
    assert demo.retire_expired() == 0


def test_demo_people_get_no_email_sms_or_push():
    from apps.notifications.models import Delivery
    from apps.notifications.services import _recipients

    traveller = demo.other_side(demo.start(demo.HOST))
    User.objects.filter(pk=traveller.pk).update(email="someone@example.com")
    deliveries = Delivery.objects.filter(notification__user=traveller)
    assert deliveries.exists()  # the host's welcome message, at least
    assert all(_recipients(d) == () for d in deliveries)


def test_demo_people_sign_with_consent_alone(settings):
    from apps.accounts.tests.factories import UserFactory
    from apps.agreements.esign.base import SigningAttempt, SigningRefused

    provider = demo.DemoAwareESignProvider()
    person = demo.other_side(demo.start(demo.HOST))
    assert provider.challenge(version=_Version(), signer=person).method == "none"
    evidence = provider.sign(_attempt(SigningAttempt, person, consent=True))
    assert evidence.provider == "demo_consent" and evidence.extra == {"demo": True}
    with pytest.raises(SigningRefused):
        provider.sign(_attempt(SigningAttempt, person, consent=False))

    # Everyone else signs as in production: with a phone code.
    assert provider.challenge(version=_Version(), signer=UserFactory()).method == "otp"
    settings.DEMO_ENABLED = False
    assert provider.challenge(version=_Version(), signer=person).method == "otp"


class _Version:
    """Just enough of an AgreementVersion for consent_text and a challenge."""

    number = 1
    pdf_sha256 = "abc123"


def _attempt(cls, signer, *, consent: bool):
    import dataclasses

    fields = {f.name for f in dataclasses.fields(cls)}
    values = {"signer": signer, "consent": consent}
    for name in fields - values.keys():
        values[name] = None if name != "otp_token" else ""
    return cls(**values)
