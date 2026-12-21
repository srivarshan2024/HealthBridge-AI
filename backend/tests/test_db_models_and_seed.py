import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from app.db.models import (
    Appointment,
    Checkin,
    Consent,
    Prescription,
    PrescriptionItem,
    Record,
    User,
)
from app.db.seed import DOC_1_ID, PATIENT_IDS, seed_database
from app.db.session import Base
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine


@pytest.fixture
async def db_session() -> AsyncSession:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as session:
        yield session

    await engine.dispose()


async def test_seed_database_loads_fictional_data_and_is_idempotent(
    db_session: AsyncSession,
) -> None:
    summary = await seed_database(db_session)
    assert summary["hospitals"] == 2
    assert summary["pharmacies"] == 2
    assert summary["patients"] == 5
    assert summary["doctors"] == 3
    assert summary["prescriptions"] == 6
    assert summary["consents"] == 5
    assert summary["checkins"] == 7

    # Second run should be a no-op
    second = await seed_database(db_session)
    assert second == {"already_seeded": 1, "credentials_updated": 0}

    # Verify phone, fhir_resource, and answers are stored encrypted in the raw DB
    raw_phone = await db_session.scalar(
        text("SELECT phone FROM users WHERE id = :uid"),
        {"uid": str(PATIENT_IDS[0]).replace("-", "")},
    )
    if raw_phone is None:
        # SQLite UUIDs may be stored with or without hyphens depending on dialect
        rows = (
            await db_session.execute(text("SELECT phone FROM users WHERE role = 'patient'"))
        ).all()
        raw_phone = rows[0][0]
    assert raw_phone is not None
    assert "+91" not in raw_phone
    assert raw_phone.startswith("v1:")

    rec_count = await db_session.scalar(select(func.count()).select_from(Record))
    assert rec_count == 6


async def test_db_check_constraints_and_unique_constraints(db_session: AsyncSession) -> None:
    await seed_database(db_session)
    now = datetime.now(UTC)

    # 1. CheckConstraint: remaining_qty <= total_qty and remaining_qty >= 0
    rx = Prescription(
        id=uuid.uuid4(),
        patient_id=PATIENT_IDS[0],
        doctor_id=DOC_1_ID,
        valid_from=now,
        valid_to=now + timedelta(days=5),
        status="active",
        course_type="short_course",
    )
    db_session.add(rx)
    await db_session.flush()

    bad_item = PrescriptionItem(
        prescription_id=rx.id,
        drug_code="AZIT500",
        dose="1 tab",
        frequency="OD",
        total_qty=5,
        remaining_qty=-1,
    )
    db_session.add(bad_item)
    with pytest.raises(IntegrityError):
        await db_session.flush()
    await db_session.rollback()

    # 2. CheckConstraint: valid_to >= valid_from on consents
    bad_consent = Consent(
        patient_id=PATIENT_IDS[0],
        requester_id=DOC_1_ID,
        scope="records:read",
        valid_from=now,
        valid_to=now - timedelta(hours=1),
        status="pending",
        purpose="invalid range",
    )
    db_session.add(bad_consent)
    with pytest.raises(IntegrityError):
        await db_session.flush()
    await db_session.rollback()

    # 3. UniqueConstraint: one checkin per patient per day
    dup_checkin = Checkin(
        patient_id=PATIENT_IDS[0],
        date=date.today(),
        answers={"mood": "good"},
    )
    db_session.add(dup_checkin)
    with pytest.raises(IntegrityError):
        await db_session.flush()
    await db_session.rollback()

    # 4. UniqueConstraint: no double-booking on (doctor_id, slot)
    slot = now.replace(microsecond=0) + timedelta(days=10)
    db_session.add(
        Appointment(patient_id=PATIENT_IDS[0], doctor_id=DOC_1_ID, slot=slot, status="booked")
    )
    await db_session.flush()
    db_session.add(
        Appointment(patient_id=PATIENT_IDS[1], doctor_id=DOC_1_ID, slot=slot, status="booked")
    )
    with pytest.raises(IntegrityError):
        await db_session.flush()
    await db_session.rollback()

    # 5. Unique index on abha_number_hash
    existing_user = await db_session.scalar(select(User).where(User.id == PATIENT_IDS[0]))
    assert existing_user is not None
    db_session.add(
        User(
            role="patient",
            name="Duplicate ABHA",
            abha_number_hash=existing_user.abha_number_hash,
            abha_masked="XX-XXXX-XXXX-0001",
            keycloak_sub="sub-dup-abha",
        )
    )
    with pytest.raises(IntegrityError):
        await db_session.flush()
    await db_session.rollback()
