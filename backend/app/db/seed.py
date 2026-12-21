import asyncio
import hashlib
import json
import uuid
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.crypto import hash_abha, hash_password, mask_abha
from app.core.logging import configure_logging, get_logger
from app.db.models import (
    Appointment,
    AuditLog,
    Checkin,
    Consent,
    DispenseLedger,
    Doctor,
    FormularyDrug,
    Hospital,
    Patient,
    Pharmacy,
    Prescription,
    PrescriptionItem,
    Record,
    User,
)
from app.db.session import get_sessionmaker

# Fixed deterministic UUIDs for idempotent demo seeding (all fictional)
HOSP_A_ID = uuid.UUID("11111111-1111-1111-1111-111111111101")
HOSP_B_ID = uuid.UUID("11111111-1111-1111-1111-111111111102")

PHARM_A_ID = uuid.UUID("22222222-2222-2222-2222-222222222201")
PHARM_B_ID = uuid.UUID("22222222-2222-2222-2222-222222222202")

ADMIN_ID = uuid.UUID("33333333-3333-3333-3333-333333333301")
DOC_1_ID = uuid.UUID("44444444-4444-4444-4444-444444444401")
DOC_2_ID = uuid.UUID("44444444-4444-4444-4444-444444444402")
DOC_3_ID = uuid.UUID("44444444-4444-4444-4444-444444444403")  # unverified

PHARM_USER_1_ID = uuid.UUID("55555555-5555-5555-5555-555555555501")
PHARM_USER_2_ID = uuid.UUID("55555555-5555-5555-5555-555555555502")

PATIENT_IDS = [
    uuid.UUID("66666666-6666-6666-6666-666666666601"),
    uuid.UUID("66666666-6666-6666-6666-666666666602"),
    uuid.UUID("66666666-6666-6666-6666-666666666603"),
    uuid.UUID("66666666-6666-6666-6666-666666666604"),
    uuid.UUID("66666666-6666-6666-6666-666666666605"),
]


async def ensure_user_credentials(session: AsyncSession) -> int:
    """Populate per-user email & Argon2 password_hash if missing (idempotent)."""
    users = (await session.scalars(select(User))).all()
    updated = 0
    cred_map: dict[str, tuple[str, str]] = {
        "sub-admin-demo-01": ("admin@healthbridge.local", "AdminPass#2026"),
        "sub-pharm-demo-01": ("pharmacist1@healthbridge.local", "PharmPass#2026"),
        "sub-pharm-demo-02": ("pharmacist2@healthbridge.local", "PharmPass#2026"),
        f"sub-{DOC_1_ID}": ("doctor1@healthbridge.local", "DoctorPass#2026"),
        f"sub-{DOC_2_ID}": ("doctor2@healthbridge.local", "DoctorPass#2026"),
        f"sub-{DOC_3_ID}": ("doctor3@healthbridge.local", "DoctorPass#2026"),
    }
    for idx in range(5):
        cred_map[f"sub-patient-demo-0{idx + 1}"] = (
            f"patient{idx + 1}@healthbridge.local",
            "PatientPass#2026",
        )

    for u in users:
        if u.email is None and u.keycloak_sub in cred_map:
            email, raw_pw = cred_map[u.keycloak_sub]
            u.email = email
            u.password_hash = hash_password(raw_pw)
            if u.role == "doctor":
                u.totp_secret = "JBSWY3DPEHPK3PXP"  # noqa: S105
            updated += 1
    if updated:
        await session.commit()
    return updated


async def seed_database(session: AsyncSession) -> dict[str, int]:
    """Seed fictional demo data idempotently. Returns counts of seeded entities."""
    existing = await session.scalar(select(Hospital.id).limit(1))
    if existing is not None:
        updated = await ensure_user_credentials(session)
        return {"already_seeded": 1, "credentials_updated": updated}

    settings = get_settings()
    pepper = settings.ABHA_PEPPER or "demo-pepper-for-seed"
    now = datetime.now(UTC)

    # 1. Hospitals (2)
    hospitals = [
        Hospital(
            id=HOSP_A_ID,
            name="Lotus Demo General Hospital",
            code="HOSP-LOTUS-01",
            city="Bengaluru",
        ),
        Hospital(
            id=HOSP_B_ID,
            name="Riverview Demo Medical Center",
            code="HOSP-RIVER-02",
            city="Pune",
        ),
    ]
    session.add_all(hospitals)

    # 2. Pharmacies (2)
    pharmacies = [
        Pharmacy(
            id=PHARM_A_ID,
            name="JanAushadhi Demo Kendra",
            license_number="DL-DEMO-KA-001",
            city="Bengaluru",
        ),
        Pharmacy(
            id=PHARM_B_ID,
            name="SevaCare Demo Pharmacy",
            license_number="DL-DEMO-MH-002",
            city="Pune",
        ),
    ]
    session.add_all(pharmacies)

    # 3. Formulary (antibiotics, long-term, taper-required)
    formulary = [
        FormularyDrug(
            drug_code="AMOX500",
            generic_name="Amoxicillin 500mg",
            category="antibiotic",
            default_course_type="short_course",
            taper_required=False,
            max_days=14,
            contraindication_tags=["penicillin"],
        ),
        FormularyDrug(
            drug_code="AZIT500",
            generic_name="Azithromycin 500mg",
            category="antibiotic",
            default_course_type="short_course",
            taper_required=False,
            max_days=7,
            contraindication_tags=["macrolide"],
        ),
        FormularyDrug(
            drug_code="METF500",
            generic_name="Metformin 500mg",
            category="long_term",
            default_course_type="long_term",
            taper_required=False,
            max_days=90,
            contraindication_tags=["renal_impairment"],
        ),
        FormularyDrug(
            drug_code="AMLO5",
            generic_name="Amlodipine 5mg",
            category="long_term",
            default_course_type="long_term",
            taper_required=False,
            max_days=90,
            contraindication_tags=[],
        ),
        FormularyDrug(
            drug_code="LEVO50",
            generic_name="Levothyroxine 50mcg",
            category="long_term",
            default_course_type="long_term",
            taper_required=False,
            max_days=90,
            contraindication_tags=[],
        ),
        FormularyDrug(
            drug_code="PRED10",
            generic_name="Prednisolone 10mg",
            category="corticosteroid",
            default_course_type="long_term",
            taper_required=True,
            max_days=60,
            contraindication_tags=["steroid"],
        ),
    ]
    session.add_all(formulary)

    # 4. Admin + Pharmacists + Doctors (3, one unverified)
    session.add(
        User(
            id=ADMIN_ID,
            role="admin",
            name="Demo Platform Admin",
            phone="+919900000000",
            keycloak_sub="sub-admin-demo-01",
            status="active",
        )
    )
    session.add_all(
        [
            User(
                id=PHARM_USER_1_ID,
                role="pharmacist",
                name="Ramesh Demo Pharmacist",
                phone="+919900000011",
                keycloak_sub="sub-pharm-demo-01",
                pharmacy_id=PHARM_A_ID,
            ),
            User(
                id=PHARM_USER_2_ID,
                role="pharmacist",
                name="Meera Demo Pharmacist",
                phone="+919900000012",
                keycloak_sub="sub-pharm-demo-02",
                pharmacy_id=PHARM_B_ID,
            ),
        ]
    )

    doc_specs = [
        (DOC_1_ID, "Dr. Ananya Demo", "NMC-DEMO-1001", HOSP_A_ID, "Internal Medicine", True),
        (DOC_2_ID, "Dr. Vikram Demo", "NMC-DEMO-1002", HOSP_B_ID, "Cardiology", True),
        (DOC_3_ID, "Dr. Kabir Unverified", "NMC-DEMO-1003", HOSP_A_ID, "Dermatology", False),
    ]
    for uid, name, reg_id, hosp_id, spec, verified in doc_specs:
        session.add(
            User(
                id=uid,
                role="doctor",
                name=name,
                phone="+919900000100",
                keycloak_sub=f"sub-{uid}",
                status="active",
            )
        )
        session.add(
            Doctor(
                user_id=uid,
                registry_id=reg_id,
                hospital_id=hosp_id,
                specialty=spec,
                verified_at=now if verified else None,
                verification_source="mock_nmc_registry" if verified else None,
            )
        )

    # 5. Patients (5 with clearly fake ABHA numbers 99-0000-0000-000X)
    patient_specs = [
        (
            "Aarav Demo",
            "99-0000-0000-0001",
            date(1988, 5, 14),
            "O+",
            ["hypertension"],
            ["penicillin"],
        ),
        ("Diya Demo", "99-0000-0000-0002", date(1992, 9, 22), "A+", ["type2_diabetes"], []),
        ("Rohan Demo", "99-0000-0000-0003", date(1979, 1, 10), "B+", ["hypothyroidism"], ["sulfa"]),
        ("Sneha Demo", "99-0000-0000-0004", date(1995, 11, 3), "AB+", [], []),
        ("Karan Demo", "99-0000-0000-0005", date(1968, 7, 19), "O-", ["asthma"], ["aspirin"]),
    ]
    for idx, (name, abha, dob, bg, conds, allergies) in enumerate(patient_specs):
        pid = PATIENT_IDS[idx]
        session.add(
            User(
                id=pid,
                role="patient",
                name=name,
                phone=f"+91990000020{idx + 1}",
                abha_number_hash=hash_abha(abha, pepper),
                abha_masked=mask_abha(abha),
                keycloak_sub=f"sub-patient-demo-0{idx + 1}",
                aadhaar_verified=(idx % 2 == 0),
                status="active",
            )
        )
        session.add(
            Patient(
                user_id=pid,
                date_of_birth=dob,
                blood_group=bg,
                conditions=conds,
                allergies=allergies,
            )
        )

    await session.flush()

    # 6. Sample FHIR R4 Records
    for idx, pid in enumerate(PATIENT_IDS[:3]):
        session.add(
            Record(
                patient_id=pid,
                hospital_id=HOSP_A_ID,
                type="Condition",
                fhir_resource={
                    "resourceType": "Condition",
                    "id": f"cond-demo-{idx + 1}",
                    "clinicalStatus": {
                        "coding": [
                            {
                                "system": "http://terminology.hl7.org/CodeSystem/condition-clinical",
                                "code": "active",
                            }
                        ]
                    },
                    "subject": {"reference": f"Patient/{pid}"},
                    "code": {"text": patient_specs[idx][4][0]},
                },
                created_by=DOC_1_ID,
                status="final",
            )
        )
        session.add(
            Record(
                patient_id=pid,
                hospital_id=HOSP_A_ID,
                type="Observation",
                fhir_resource={
                    "resourceType": "Observation",
                    "id": f"obs-demo-{idx + 1}",
                    "status": "final",
                    "code": {"text": "Blood Pressure Systolic"},
                    "subject": {"reference": f"Patient/{pid}"},
                    "valueQuantity": {"value": 124 + idx * 4, "unit": "mmHg"},
                },
                created_by=DOC_1_ID,
                status="final",
            )
        )

    # 7. Consents in each state: pending, approved, denied, revoked, expired
    consent_specs = [
        (PATIENT_IDS[0], DOC_1_ID, "records:read", now, now + timedelta(hours=24), "approved"),
        (PATIENT_IDS[1], DOC_1_ID, "records:read", now, now + timedelta(hours=12), "pending"),
        (PATIENT_IDS[2], DOC_2_ID, "records:read:labs", now, now + timedelta(hours=24), "denied"),
        (
            PATIENT_IDS[3],
            DOC_1_ID,
            "records:read",
            now - timedelta(hours=2),
            now + timedelta(hours=22),
            "revoked",
        ),
        (
            PATIENT_IDS[4],
            DOC_2_ID,
            "records:read",
            now - timedelta(days=2),
            now - timedelta(days=1),
            "expired",
        ),
    ]
    for pat_id, req_id, scope, vfrom, vto, cstatus in consent_specs:
        session.add(
            Consent(
                patient_id=pat_id,
                requester_id=req_id,
                scope=scope,
                valid_from=vfrom,
                valid_to=vto,
                status=cstatus,
                purpose="OPD consultation demo",
            )
        )

    # 8. Prescriptions in each state: draft, active, partly_dispensed, completed, expired, revoked
    rx_states = [
        ("draft", "AMLO5", 30, 30, now, now + timedelta(days=30), "long_term"),
        ("active", "AZIT500", 5, 5, now, now + timedelta(days=5), "short_course"),
        ("partly_dispensed", "METF500", 30, 15, now, now + timedelta(days=30), "long_term"),
        (
            "completed",
            "AZIT500",
            3,
            0,
            now - timedelta(days=1),
            now + timedelta(days=4),
            "short_course",
        ),
        (
            "expired",
            "AMOX500",
            10,
            10,
            now - timedelta(days=10),
            now - timedelta(days=3),
            "short_course",
        ),
        ("revoked", "LEVO50", 30, 30, now, now + timedelta(days=30), "long_term"),
    ]
    for idx, (rstatus, drug, total_q, rem_q, vfrom, vto, ctype) in enumerate(rx_states):
        rx_id = uuid.UUID(f"77777777-7777-7777-7777-77777777770{idx + 1}")
        item_id = uuid.UUID(f"88888888-8888-8888-8888-88888888880{idx + 1}")
        rx = Prescription(
            id=rx_id,
            patient_id=PATIENT_IDS[idx % len(PATIENT_IDS)],
            doctor_id=DOC_1_ID,
            valid_from=vfrom,
            valid_to=vto,
            status=rstatus,
            course_type=ctype,
            qr_token=f"demo-qr-{rstatus}-{idx + 1}" if rstatus != "draft" else None,
        )
        item = PrescriptionItem(
            id=item_id,
            prescription_id=rx_id,
            drug_code=drug,
            dose="1 tab",
            frequency="OD",
            total_qty=total_q,
            remaining_qty=rem_q,
            refills_allowed=2 if ctype == "long_term" else 0,
            refills_used=0,
            taper_required=False,
        )
        session.add(rx)
        session.add(item)
        await session.flush()

        if total_q > rem_q:
            session.add(
                DispenseLedger(
                    item_id=item_id,
                    pharmacy_id=PHARM_A_ID,
                    qty=total_q - rem_q,
                )
            )

    # 9. Appointments & 7 days of Check-ins
    session.add_all(
        [
            Appointment(
                patient_id=PATIENT_IDS[0],
                doctor_id=DOC_1_ID,
                slot=now + timedelta(days=1),
                status="booked",
                appointment_type="in_person",
            ),
            Appointment(
                patient_id=PATIENT_IDS[1],
                doctor_id=DOC_2_ID,
                slot=now + timedelta(days=2),
                status="booked",
                appointment_type="online",
            ),
        ]
    )
    today = date.today()
    for day_offset in range(7):
        session.add(
            Checkin(
                patient_id=PATIENT_IDS[0],
                date=today - timedelta(days=day_offset),
                answers={
                    "mood": "good" if day_offset % 2 == 0 else "okay",
                    "took_medicine": True,
                    "symptoms": [],
                },
            )
        )

    # 10. Genesis Audit Log entry
    prev_hash = "0" * 64
    canonical = json.dumps(
        {
            "actor_id": str(ADMIN_ID),
            "action": "system.seed",
            "resource": "database:demo_seed",
            "at": now.isoformat(),
        },
        separators=(",", ":"),
        sort_keys=True,
    )
    digest = hashlib.sha256((prev_hash + canonical).encode("utf-8")).hexdigest()
    session.add(
        AuditLog(
            actor_id=ADMIN_ID,
            action="system.seed",
            resource="database:demo_seed",
            prev_hash=prev_hash,
            hash=digest,
            at=now,
        )
    )

    await session.commit()
    await ensure_user_credentials(session)
    return {
        "hospitals": len(hospitals),
        "pharmacies": len(pharmacies),
        "formulary": len(formulary),
        "patients": len(patient_specs),
        "doctors": len(doc_specs),
        "prescriptions": len(rx_states),
        "consents": len(consent_specs),
        "checkins": 7,
    }


async def _run() -> None:
    configure_logging()
    logger = get_logger("app.db.seed")
    factory = get_sessionmaker()
    async with factory() as session:
        summary = await seed_database(session)
        logger.info("database_seeded", summary=summary)


if __name__ == "__main__":
    asyncio.run(_run())
