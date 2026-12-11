import uuid

from app.domain.policy import Action, Actor, ResourceContext, Role, can


def test_inactive_actor_is_always_denied() -> None:
    uid = uuid.uuid4()
    actor = Actor(user_id=uid, role=Role.PATIENT, keycloak_sub="s1", status="suspended")
    assert not can(actor, Action.PATIENT_PROFILE_READ, ResourceContext("patient", patient_id=uid))


def test_patient_can_only_access_own_resources() -> None:
    p1 = uuid.uuid4()
    p2 = uuid.uuid4()
    actor = Actor(user_id=p1, role=Role.PATIENT, keycloak_sub="sub-p1")

    assert can(actor, Action.RECORD_READ, ResourceContext("record", patient_id=p1))
    assert not can(actor, Action.RECORD_READ, ResourceContext("record", patient_id=p2))
    assert not can(
        actor, Action.PRESCRIPTION_CREATE, ResourceContext("prescription", patient_id=p1)
    )


def test_doctor_requires_mfa_and_verification_and_consent() -> None:
    d1 = uuid.uuid4()
    p1 = uuid.uuid4()

    no_mfa = Actor(
        user_id=d1,
        role=Role.DOCTOR,
        keycloak_sub="sub-d1",
        mfa_verified=False,
        is_verified_doctor=True,
    )
    assert not can(no_mfa, Action.PATIENT_ABHA_LOOKUP, ResourceContext("patient"))

    unverified = Actor(
        user_id=d1,
        role=Role.DOCTOR,
        keycloak_sub="sub-d1",
        mfa_verified=True,
        is_verified_doctor=False,
    )
    assert can(unverified, Action.PATIENT_ABHA_LOOKUP, ResourceContext("patient"))
    assert can(unverified, Action.CONSENT_REQUEST, ResourceContext("consent"))
    assert not can(unverified, Action.PRESCRIPTION_CREATE, ResourceContext("prescription"))
    assert not can(unverified, Action.EMERGENCY_OVERRIDE, ResourceContext("consent"))

    verified = Actor(
        user_id=d1,
        role=Role.DOCTOR,
        keycloak_sub="sub-d1",
        mfa_verified=True,
        is_verified_doctor=True,
    )
    # Record read requires active consent (with matching scope) or emergency override
    assert not can(verified, Action.RECORD_READ, ResourceContext("record", patient_id=p1))
    assert can(
        verified,
        Action.RECORD_READ,
        ResourceContext(
            "record",
            patient_id=p1,
            has_active_consent=True,
            consent_scopes=frozenset({"records:read"}),
            required_scope="records:read",
        ),
    )
    assert not can(
        verified,
        Action.RECORD_READ,
        ResourceContext(
            "record",
            patient_id=p1,
            has_active_consent=True,
            consent_scopes=frozenset({"records:read:labs"}),
            required_scope="records:read",
        ),
    )
    assert can(
        verified,
        Action.RECORD_READ,
        ResourceContext("record", patient_id=p1, has_emergency_override=True),
    )
    assert can(verified, Action.PRESCRIPTION_SIGN, ResourceContext("prescription", doctor_id=d1))
    assert can(verified, Action.PRESCRIPTION_REVOKE, ResourceContext("prescription", doctor_id=d1))
    assert not can(
        verified,
        Action.PRESCRIPTION_REVOKE,
        ResourceContext("prescription", doctor_id=uuid.uuid4()),
    )


def test_pharmacist_requires_pharmacy_and_qr_for_read() -> None:
    u1 = uuid.uuid4()
    no_pharm = Actor(user_id=u1, role=Role.PHARMACIST, keycloak_sub="sub-ph0", pharmacy_id=None)
    assert not can(no_pharm, Action.PHARMACY_VERIFY, ResourceContext("prescription"))

    pharm = Actor(
        user_id=u1, role=Role.PHARMACIST, keycloak_sub="sub-ph1", pharmacy_id=uuid.uuid4()
    )
    assert can(pharm, Action.PHARMACY_VERIFY, ResourceContext("prescription"))
    assert can(pharm, Action.PHARMACY_DISPENSE, ResourceContext("prescription"))
    assert not can(
        pharm, Action.PRESCRIPTION_READ, ResourceContext("prescription", qr_verified=False)
    )
    assert can(pharm, Action.PRESCRIPTION_READ, ResourceContext("prescription", qr_verified=True))


def test_admin_cannot_read_medical_content() -> None:
    admin = Actor(user_id=uuid.uuid4(), role=Role.ADMIN, keycloak_sub="sub-adm")
    assert can(admin, Action.ADMIN_DOCTOR_VERIFY, ResourceContext("doctor"))
    assert can(admin, Action.ADMIN_AUDIT_VERIFY, ResourceContext("audit_log"))
    assert not can(admin, Action.ADMIN_METRICS_READ, ResourceContext("record"))
    assert not can(admin, Action.ADMIN_METRICS_READ, ResourceContext("fhir_resource"))
    assert not can(admin, Action.ADMIN_METRICS_READ, ResourceContext("checkin"))
    assert not can(admin, Action.ADMIN_METRICS_READ, ResourceContext("ai_message"))


def test_doctor_and_pharmacist_remaining_policy_branches() -> None:
    d1 = uuid.uuid4()
    p1 = uuid.uuid4()
    doc = Actor(
        user_id=d1,
        role=Role.DOCTOR,
        keycloak_sub="sub-d1",
        mfa_verified=True,
        is_verified_doctor=True,
    )
    assert can(
        doc,
        Action.RECORD_READ,
        ResourceContext("record", patient_id=p1, has_active_consent=True, required_scope=None),
    )
    assert can(doc, Action.PRESCRIPTION_READ, ResourceContext("prescription", doctor_id=d1))
    assert can(
        doc,
        Action.PRESCRIPTION_READ,
        ResourceContext("prescription", doctor_id=uuid.uuid4(), has_active_consent=True),
    )
    assert can(doc, Action.APPOINTMENT_READ, ResourceContext("appointment", doctor_id=d1))
    assert can(doc, Action.CHECKIN_READ, ResourceContext("checkin", has_active_consent=True))
    assert not can(doc, Action.CHECKIN_READ, ResourceContext("checkin", has_active_consent=False))
    assert not can(doc, Action.ADMIN_USER_MANAGE, ResourceContext("user"))

    pharm = Actor(
        user_id=uuid.uuid4(), role=Role.PHARMACIST, keycloak_sub="sub-ph", pharmacy_id=uuid.uuid4()
    )
    assert not can(pharm, Action.RECORD_READ, ResourceContext("record", patient_id=p1))
