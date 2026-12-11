import base64
import json
import uuid
from typing import Any, Protocol

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)


def canonical_prescription_bytes(payload: dict[str, Any]) -> bytes:
    """Serialize prescription signing payload deterministically."""
    return json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")


class KeyVaultProtocol(Protocol):
    """Interface for KMS/Vault holding per-doctor Ed25519 signing keys."""

    def get_or_create_public_key_pem(self, doctor_id: uuid.UUID) -> str: ...

    def sign(self, doctor_id: uuid.UUID, message: bytes) -> str: ...

    def verify(self, doctor_id: uuid.UUID, message: bytes, signature_b64: str) -> bool: ...


class MockKeyVault:
    """In-memory mock KMS/Vault for Ed25519 doctor signing keys."""

    def __init__(self) -> None:
        self._keys: dict[uuid.UUID, Ed25519PrivateKey] = {}

    def _get_or_create_key(self, doctor_id: uuid.UUID) -> Ed25519PrivateKey:
        if doctor_id not in self._keys:
            self._keys[doctor_id] = Ed25519PrivateKey.generate()
        return self._keys[doctor_id]

    def get_or_create_public_key_pem(self, doctor_id: uuid.UUID) -> str:
        priv = self._get_or_create_key(doctor_id)
        pem = priv.public_key().public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        )
        return pem.decode("ascii")

    def sign(self, doctor_id: uuid.UUID, message: bytes) -> str:
        priv = self._get_or_create_key(doctor_id)
        sig = priv.sign(message)
        return base64.urlsafe_b64encode(sig).decode("ascii")

    def verify(self, doctor_id: uuid.UUID, message: bytes, signature_b64: str) -> bool:
        priv = self._keys.get(doctor_id)
        if priv is None:
            return False
        pub: Ed25519PublicKey = priv.public_key()
        try:
            sig = base64.urlsafe_b64decode(signature_b64.encode("ascii"))
            pub.verify(sig, message)
            return True
        except Exception:
            return False


_vault_singleton: MockKeyVault | None = None


def get_key_vault() -> KeyVaultProtocol:
    global _vault_singleton
    if _vault_singleton is None:
        _vault_singleton = MockKeyVault()
    return _vault_singleton
