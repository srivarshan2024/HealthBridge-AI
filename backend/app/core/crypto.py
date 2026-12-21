import base64
import hashlib
import hmac
import json
import os
import struct
import time
from typing import Any

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

_pwd_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    """Hash a user password with Argon2id."""
    return _pwd_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against an Argon2id hash."""
    try:
        return _pwd_hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def verify_totp(secret_b32: str, code: str, window: int = 1) -> bool:
    """Verify a 6-digit RFC 6238 TOTP code against a base32 secret."""
    cleaned = code.strip()
    if len(cleaned) != 6 or not cleaned.isdigit():
        return False
    try:
        key = base64.b32decode(secret_b32.strip().upper() + "=" * (-len(secret_b32.strip()) % 8))
    except Exception:
        return False
    counter = int(time.time() // 30)
    for offset in range(-window, window + 1):
        msg = struct.pack(">Q", counter + offset)
        digest = hmac.new(key, msg, hashlib.sha1).digest()  # noqa: S324
        pos = digest[-1] & 0x0F
        truncated = struct.unpack(">I", digest[pos : pos + 4])[0] & 0x7FFFFFFF
        if f"{truncated % 1_000_000:06d}" == cleaned:
            return True
    return False


def hash_abha(abha_number: str, pepper: str) -> str:
    """Compute a deterministic salted HMAC-SHA256 hash of an ABHA number."""
    normalized = abha_number.strip().replace("-", "").replace(" ", "")
    return hmac.new(
        pepper.encode("utf-8"),
        normalized.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def mask_abha(abha_number: str) -> str:
    """Return a masked ABHA string showing only the last 4 digits."""
    digits = "".join(ch for ch in abha_number if ch.isdigit())
    if len(digits) <= 4:
        return "*" * len(digits)
    return f"XX-XXXX-XXXX-{digits[-4:]}"


class EnvelopeCipher:
    """Application-level AES-256-GCM envelope encryption with key_id for rotation."""

    def __init__(self, key_id: str, master_key_b64: str) -> None:
        self.key_id = key_id
        raw = base64.b64decode(master_key_b64) if master_key_b64 else b""
        if len(raw) not in (16, 24, 32):
            # Derive a 32-byte key in dev/test if a short or empty key is supplied
            raw = hashlib.sha256(master_key_b64.encode("utf-8")).digest()
        self._keys: dict[str, bytes] = {key_id: raw}

    def register_key(self, key_id: str, key_b64: str) -> None:
        """Register an additional key version for decryption during key rotation."""
        raw = base64.b64decode(key_b64)
        if len(raw) != 32:
            raw = hashlib.sha256(key_b64.encode("utf-8")).digest()
        self._keys[key_id] = raw

    def encrypt_str(self, plaintext: str, aad: str = "") -> str:
        """Encrypt a string and return `<key_id>:<nonce_b64>:<ct_b64>`."""
        key = self._keys[self.key_id]
        nonce = os.urandom(12)
        aesgcm = AESGCM(key)
        ct = aesgcm.encrypt(nonce, plaintext.encode("utf-8"), aad.encode("utf-8") or None)
        return (
            f"{self.key_id}:"
            f"{base64.urlsafe_b64encode(nonce).decode('ascii')}:"
            f"{base64.urlsafe_b64encode(ct).decode('ascii')}"
        )

    def decrypt_str(self, token: str, aad: str = "") -> str:
        """Decrypt a token produced by `encrypt_str`."""
        parts = token.split(":", 2)
        if len(parts) != 3:
            raise ValueError("Invalid encrypted envelope format")
        key_id, nonce_b64, ct_b64 = parts
        if key_id not in self._keys:
            raise KeyError(f"Unknown encryption key_id: {key_id}")
        nonce = base64.urlsafe_b64decode(nonce_b64)
        ct = base64.urlsafe_b64decode(ct_b64)
        aesgcm = AESGCM(self._keys[key_id])
        pt = aesgcm.decrypt(nonce, ct, aad.encode("utf-8") or None)
        return pt.decode("utf-8")

    def encrypt_json(self, data: Any, aad: str = "") -> str:
        """Serialize JSON canonically and encrypt it."""
        serialized = json.dumps(data, separators=(",", ":"), sort_keys=True)
        return self.encrypt_str(serialized, aad=aad)

    def decrypt_json(self, token: str, aad: str = "") -> Any:
        """Decrypt and deserialize a JSON payload."""
        return json.loads(self.decrypt_str(token, aad=aad))
