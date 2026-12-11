# ADR 0001: Use ARQ with Redis for Background Jobs

- **Status:** Accepted
- **Date:** 2026-12-11

## Context
The backend requires a Redis-backed background job runner for:
- Consent expiry & Redis cache purging
- Prescription expiry & taper-required review alerts
- Appointment & daily check-in reminders
- Nightly audit hash-chain verification

## Decision
Use **ARQ** (`arq`) with Redis 7 instead of Celery.

## Justification
1. **Native `asyncio`:** HealthBridge-AI uses FastAPI, SQLAlchemy 2.x async (`asyncpg`), and `redis.asyncio`. ARQ runs natively on the same async event loop model, letting workers reuse the exact same async repository/service layer without sync-to-async bridges.
2. **Lightweight footprint:** ARQ has minimal dependencies and fast startup compared to Celery + kombu + billiard.
3. **Built-in cron & retries:** ARQ supports cron jobs (`cron(...)`), job timeouts, retries, and Redis-backed scheduling out of the box.
4. **Horizontal safety:** Combined with PostgreSQL advisory locks (`pg_try_advisory_lock`), ARQ workers can run safely across multiple replicas.
