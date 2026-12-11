from enum import StrEnum


class ConsentStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    DENIED = "denied"
    REVOKED = "revoked"
    EXPIRED = "expired"


_ALLOWED_TRANSITIONS: dict[ConsentStatus, frozenset[ConsentStatus]] = {
    ConsentStatus.PENDING: frozenset({ConsentStatus.APPROVED, ConsentStatus.DENIED}),
    ConsentStatus.APPROVED: frozenset({ConsentStatus.REVOKED, ConsentStatus.EXPIRED}),
    ConsentStatus.DENIED: frozenset(),
    ConsentStatus.REVOKED: frozenset(),
    ConsentStatus.EXPIRED: frozenset(),
}


class InvalidConsentTransitionError(ValueError):
    """Raised when an illegal consent state transition is attempted."""


def transition_consent(current: ConsentStatus, target: ConsentStatus) -> ConsentStatus:
    """Validate and return the next consent status."""
    allowed = _ALLOWED_TRANSITIONS.get(current, frozenset())
    if target not in allowed:
        raise InvalidConsentTransitionError(
            f"Cannot transition consent from {current.value} to {target.value}"
        )
    return target
