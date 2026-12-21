"""Seed the static admin account (development/demo).

Creates or updates: email=admin@gmail.com, password=Admin@1234, role=admin, status=active.
Run from backend dir: python -m app.scripts.seed_admin
"""
from __future__ import annotations

import asyncio
import uuid

from sqlalchemy import func, select

from app.core.crypto import hash_password
from app.db.models import User
from app.db.session import get_sessionmaker


async def seed_admin() -> None:
    factory = get_sessionmaker()
    async with factory() as db:
        email = "admin@gmail.com"
        existing = await db.scalar(select(User).where(func.lower(User.email) == email.lower()))
        if existing is not None:
            existing.password_hash = hash_password("Admin@1234")
            existing.role = "admin"
            existing.status = "active"
            existing.name = existing.name or "Platform Admin"
            if not existing.keycloak_sub or existing.keycloak_sub.startswith("sub-"):
                existing.keycloak_sub = "local-admin-static"
            await db.commit()
            print("Updated existing admin user (admin@gmail.com).")
            return
        user = User(
            id=uuid.uuid4(),
            role="admin",
            name="Platform Admin",
            email=email,
            password_hash=hash_password("Admin@1234"),
            phone=None,
            abha_number_hash=None,
            abha_masked=None,
            keycloak_sub="local-admin-static",
            aadhaar_verified=False,
            status="active",
        )
        db.add(user)
        await db.commit()
        print("Created admin user: admin@gmail.com / Admin@1234")


if __name__ == "__main__":
    asyncio.run(seed_admin())
