from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    APP_NAME: str = "HealthBridge-AI"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: Literal["development", "staging", "production", "test"] = "development"
    DEMO_MODE: bool = True
    INTEGRATIONS_MODE: Literal["mock", "live"] = "mock"
    API_V1_PREFIX: str = "/api/v1"

    # Strict CORS allow-list (Next.js frontend origin only)
    CORS_ORIGINS: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])

    # Database
    DATABASE_URL: str = (
        "postgresql+asyncpg://healthbridge:healthbridge_dev@localhost:5432/healthbridge"
    )

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # MinIO / S3
    S3_ENDPOINT_URL: str = "http://localhost:9000"
    S3_ACCESS_KEY: str = ""
    S3_SECRET_KEY: str = ""
    S3_BUCKET_NAME: str = "healthbridge-records"
    S3_REGION: str = "ap-south-1"

    # Keycloak OIDC
    KEYCLOAK_URL: str = "http://localhost:8080"
    KEYCLOAK_REALM: str = "healthbridge"
    KEYCLOAK_CLIENT_ID: str = "healthbridge-api"
    KEYCLOAK_JWKS_URL: str = (
        "http://localhost:8080/realms/healthbridge/protocol/openid-connect/certs"
    )
    KEYCLOAK_ISSUER: str = "http://localhost:8080/realms/healthbridge"

    # Cryptography & Privacy (must be supplied via env / secrets manager)
    ABHA_PEPPER: str = ""
    ENCRYPTION_KEY_ID: str = "v1"
    ENCRYPTION_MASTER_KEY: str = ""

    # Rate limits
    RATE_LIMIT_DEFAULT: str = "120/minute"
    RATE_LIMIT_AUTH: str = "10/minute"
    RATE_LIMIT_ABHA_LOOKUP: str = "20/minute"
    RATE_LIMIT_DISPENSE: str = "30/minute"

    # Request limits
    MAX_REQUEST_SIZE_BYTES: int = 10 * 1024 * 1024  # 10 MB

    # Consent & Prescription limits
    MAX_CONSENT_DURATION_HOURS: int = 168
    EMERGENCY_OVERRIDE_DURATION_HOURS: int = 2


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
