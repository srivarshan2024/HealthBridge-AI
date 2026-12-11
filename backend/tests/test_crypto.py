import base64
import os

import pytest
from app.core.crypto import EnvelopeCipher, hash_abha, mask_abha


def test_hash_abha_is_deterministic_and_normalizes_hyphens() -> None:
    pepper = "test-pepper-123"
    h1 = hash_abha("99-0000-0000-0001", pepper)
    h2 = hash_abha("99000000000001", pepper)
    h3 = hash_abha("99-0000-0000-0002", pepper)

    assert h1 == h2
    assert h1 != h3
    assert len(h1) == 64


def test_mask_abha_shows_only_last_four_digits() -> None:
    assert mask_abha("99-0000-0000-0001") == "XX-XXXX-XXXX-0001"
    assert mask_abha("123") == "***"


def test_envelope_cipher_roundtrip_and_key_rotation() -> None:
    key_v1 = base64.b64encode(os.urandom(32)).decode("ascii")
    key_v2 = base64.b64encode(os.urandom(32)).decode("ascii")

    cipher_v1 = EnvelopeCipher("v1", key_v1)
    token = cipher_v1.encrypt_json({"bp": "120/80"}, aad="patient:1")
    assert token.startswith("v1:")

    # Rotate to v2 while retaining v1 for decryption
    cipher_v2 = EnvelopeCipher("v2", key_v2)
    cipher_v2.register_key("v1", key_v1)

    assert cipher_v2.decrypt_json(token, aad="patient:1") == {"bp": "120/80"}

    with pytest.raises(ValueError, match="Invalid encrypted envelope"):
        cipher_v2.decrypt_str("bad-token")
