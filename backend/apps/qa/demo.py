"""The no-sign-in demo for test environments (staging, local): POST /api/v1/demo/start/.

Each start builds a private world: a host (approved business, a property, a paid plan)
and a traveller (complete, ID-verified profile), plus a few sample travellers, with gigs,
applications and bookings at the stages worth trying. The visitor is signed in as the
side they chose and can switch to the other side of the same world.

Demo people have phone numbers in a reserved range (+91 9002 NNNNN K: world N, person K;
the host is K=0, the traveller K=1). That range:

- can't sign in with a phone code (accounts.services.auth refuses it), so the real owner
  of such a number never lands in someone's demo;
- gets no email, SMS or push (notifications.services skips it);
- signs agreements with consent alone (DemoAwareESignProvider): there's no phone to send
  a code to.

A world lasts DEMO_LIFETIME. Starting a demo first retires expired worlds: their people
are switched off (their tokens stop working) and their open gigs closed.

Off unless settings.DEMO_ENABLED, which production forces off.
"""

import datetime
import logging

from django.conf import settings
from django.db import connection, transaction
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.qa.seed import Seeder, load_personas

logger = logging.getLogger(__name__)

DEMO_PHONE_PREFIX = "+919002"
DEMO_LIFETIME = datetime.timedelta(hours=24)
HOST, TRAVELLER = "host", "traveller"
SIDES = (HOST, TRAVELLER)
_SLOT = {HOST: 0, TRAVELLER: 1}
_MAX_WORLD = 99_999
_LOCK_ID = 0x0DE30  # pg advisory lock: one world number at a time
RETIRE_BATCH = 50  # people per start, so a start stays quick after a quiet spell


class DemoUnavailable(Exception):
    pass


def demo_enabled() -> bool:
    return bool(getattr(settings, "DEMO_ENABLED", False))


def is_demo_phone(phone: str | None) -> bool:
    return bool(phone) and phone.startswith(DEMO_PHONE_PREFIX)


def is_demo_user(user) -> bool:
    return is_demo_phone(getattr(user, "phone", None))


def demo_phone(world: int, slot: int) -> str:
    return f"{DEMO_PHONE_PREFIX}{world:05d}{slot}"


def side_of(user) -> str | None:
    """HOST or TRAVELLER for a world's main people; None for anyone else."""
    if not is_demo_user(user):
        return None
    slot = int(user.phone[-1])
    return {0: HOST, 1: TRAVELLER}.get(slot)


def other_side(user) -> User:
    """The same world's person on the other side, if they're still active."""
    side = side_of(user)
    if side is None:
        raise DemoUnavailable("Only a demo's host or traveller can switch sides.")
    world = int(user.phone[len(DEMO_PHONE_PREFIX) : -1])
    other = TRAVELLER if side == HOST else HOST
    partner = User.objects.filter(phone=demo_phone(world, _SLOT[other]), is_active=True).first()
    if partner is None or is_expired(user):
        raise DemoUnavailable("This demo has ended. Start a new one.")
    return partner


def is_expired(user, now=None) -> bool:
    return user.created_at < (now or timezone.now()) - DEMO_LIFETIME


# ---------- building a world ----------


class DemoSeeder(Seeder):
    """Builds one demo world through the same services the app uses (see Seeder)."""

    def __init__(self, world: int):
        base = load_personas()
        personas = {
            HOST: {
                **base["hostel_owner"],
                "phone": demo_phone(world, _SLOT[HOST]),
                "name": "Kavya Rao",
                "business_name": "Pinecone Hostel (demo)",
            },
            TRAVELLER: {
                **base["volunteer"],
                "phone": demo_phone(world, _SLOT[TRAVELLER]),
                "name": "Arjun Mehta",
            },
            # Reviews the host's business check (Seeder.business_case).
            "admin": base["admin"],
        }
        self.world = world
        self._slot = _SLOT[TRAVELLER]
        super().__init__(batch=0, personas=personas)

    def gig_title(self, title: str) -> str:
        return title  # the business name already says "(demo)"

    def _admin(self, user: User, spec: dict) -> None:
        """Reuse the seed's admin as it is (no password or role changes per demo)."""
        if user.role != Role.ADMIN:
            super()._admin(user, spec)

    def _extra_phone(self) -> str:
        self._slot += 1
        if self._slot > 9:
            raise ValueError("A demo world has room for eight sample travellers.")
        return demo_phone(self.world, self._slot)

    def _consents(self, user: User) -> None:
        from apps.privacy.models import ConsentSource, Purpose
        from apps.privacy.services.consents import current_version, record_sign_up

        record_sign_up(
            user,
            terms_version=current_version(Purpose.TERMS),
            privacy_version=current_version(Purpose.PRIVACY),
            source=ConsentSource.SYSTEM,
        )

    def _run(self) -> None:
        from apps.applications.constants import ApplicationStatus
        from apps.applications.services import transition as move_application
        from apps.bookings.lifecycle import Actor, BookingStatus
        from apps.bookings.services import accept_offer
        from apps.bookings.services import transition as move_booking
        from apps.chat import services as chat
        from apps.gigs.constants import GigStatus
        from apps.verification.constants import CaseStatus

        host, traveller = self.persona(HOST), self.persona(TRAVELLER)
        for person in (host, traveller):
            self._consents(person)
        self.business_case(host, CaseStatus.APPROVED)
        self._id_badge(host)  # test environments can't run a real ID check
        self.payout_account(traveller)
        prop = self.property_for(host, self.personas[HOST])

        def stay(title: str, talent: User):
            return self.gig(host, prop, title=title, slots=1, **self.window(talent))

        # The host's open gig, with applicants at the first stages of hiring.
        open_gig = self.gig(host, prop, title="Front desk volunteer", slots=6)
        self.application(open_gig, traveller)
        self.application(open_gig, self.extra_talent("Priya Nair"))
        shortlisted = self.application(open_gig, self.extra_talent("Sam D'Souza"))
        interview = self.application(open_gig, self.extra_talent("Ishaan Kapoor"))
        for application, path in (
            (shortlisted, [ApplicationStatus.SHORTLISTED]),
            (interview, [ApplicationStatus.SHORTLISTED, ApplicationStatus.INTERVIEW]),
        ):
            for to in path:
                move_application(application.pk, to, actor=Actor.VENDOR, user=host, reason="Demo")
        self.gig(host, prop, title="Café barista", status=GigStatus.DRAFT)

        # The traveller's offer, accepted: the agreement waits for both signatures.
        signing = self.application(stay("Hostel social media helper", traveller), traveller)
        self.offer(signing)
        accept_offer(signing.pk, talent=traveller)
        conversation = chat.vendor_open(signing.pk, vendor=host)
        chat.send(
            conversation.pk,
            sender=host,
            body="Welcome aboard! Sign the agreement when you can, and ask me anything.",
        )

        # A stay the traveller finished: both sides can leave a review.
        finished = self.booking(stay("Winter season crew", traveller), traveller)
        self.move_into_past(finished, 25)
        self.check_in(finished)
        move_booking(
            finished.pk, BookingStatus.COMPLETED, actor=Actor.VENDOR, user=host, reason="Done."
        )

        # For the host's day: someone arriving today and someone staying now.
        guest = self.extra_talent("Neha Kulkarni")
        arriving = self.booking(stay("Kitchen helper", guest), guest)
        self.move_into_past(arriving, 0)
        guest = self.extra_talent("Kabir Singh")
        staying = self.booking(stay("Trek guide", guest), guest)
        self.move_into_past(staying, 3)
        self.check_in(staying, delivering=False)


def _next_world() -> int:
    """The next free world number. Call inside a transaction (takes a lock until commit)."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_advisory_xact_lock(%s)", [_LOCK_ID])
    last = (
        User.objects.filter(phone__startswith=DEMO_PHONE_PREFIX)
        .order_by("-phone")
        .values_list("phone", flat=True)
        .first()
    )
    world = int(last[len(DEMO_PHONE_PREFIX) : -1]) + 1 if last else 1
    if world > _MAX_WORLD:
        raise DemoUnavailable("No demo numbers left. Clear old demo people first.")
    return world


def start(side: str) -> User:
    """Build a new world and return the person on `side`."""
    if not demo_enabled():
        raise DemoUnavailable("The demo isn't available here.")
    if side not in SIDES:
        raise ValueError(f"side must be one of {SIDES}")
    retire_expired()
    with transaction.atomic():
        world = _next_world()
        seeder = DemoSeeder(world)
        seeder.run()
    logger.info("Demo started", extra={"world": world, "side": side})
    return seeder.users[side]


# ---------- retiring ----------


def retire_expired(now=None) -> int:
    """Switch off people of worlds older than DEMO_LIFETIME and close their open gigs."""
    from apps.common.services.audit import log_action
    from apps.gigs import services as gigs
    from apps.gigs.constants import Actor, GigStatus
    from apps.gigs.models import Gig

    now = now or timezone.now()
    people = list(
        User.objects.filter(
            phone__startswith=DEMO_PHONE_PREFIX,
            is_active=True,
            created_at__lt=now - DEMO_LIFETIME,
        ).order_by("created_at")[:RETIRE_BATCH]
    )
    for person in people:
        with transaction.atomic():
            if person.role == Role.VENDOR:
                open_gigs = Gig.objects.filter(
                    vendor=person,
                    status__in=(GigStatus.LIVE, GigStatus.PAUSED, GigStatus.FILLED),
                ).values_list("pk", flat=True)
                for gig_id in open_gigs:
                    gigs.transition(
                        gig_id, GigStatus.CLOSED, actor=Actor.SYSTEM, reason="Demo ended."
                    )
            User.objects.filter(pk=person.pk).update(is_active=False)
            log_action(
                actor=None,
                action="demo.retired",
                obj=person,
                before={"is_active": True},
                after={"is_active": False},
            )
    return len(people)


# ---------- signing ----------


class DemoAwareESignProvider:
    """Test environments' signer: demo people sign with consent alone (no phone to send a
    code to); everyone else signs exactly as in production (InAppESignProvider)."""

    name = "in_app_otp"
    demo_name = "demo_consent"

    def __init__(self):
        from apps.agreements.esign.inapp import InAppESignProvider

        self._real = InAppESignProvider()

    def _demo(self, signer) -> bool:
        return demo_enabled() and is_demo_user(signer)

    def challenge(self, *, version, signer):
        from apps.agreements.esign.base import Challenge, consent_text

        if self._demo(signer):
            return Challenge(method="none", consent_text=consent_text(version))
        return self._real.challenge(version=version, signer=signer)

    def sign(self, attempt):
        import uuid

        from apps.agreements.esign.base import SignatureEvidence, SigningRefused

        if not self._demo(attempt.signer):
            return self._real.sign(attempt)
        if not attempt.consent:
            raise SigningRefused("Signing needs consent.")
        return SignatureEvidence(
            provider=self.demo_name,
            reference=f"demo-{uuid.uuid4()}",
            phone=attempt.signer.phone or "",
            extra={"demo": True},
        )
