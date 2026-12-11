# HealthBridge-AI Threat Model (STRIDE)

Scope: **Consent Flow**, **Prescription Signing**, and **Pharmacy Scan & Dispense**.

## 1. Consent Flow

| STRIDE | Threat | Mitigation in Backend |
|---|---|---|
| **Spoofing** | Unauthenticated or non-MFA actor requests consent or reads records | Keycloak OIDC RS256 JWT validation; doctors must present TOTP MFA claim (`acr`/`amr`), enforced in `get_current_actor` and `can(actor, action, resource)`. |
| **Tampering** | Doctor alters consent duration/scope or patient's consent record | Server computes `valid_from`/`valid_to` capped at `MAX_CONSENT_DURATION_HOURS`; DB `CHECK (valid_to >= valid_from)`; state machine rejects illegal transitions. |
| **Repudiation** | Doctor denies accessing records or patient denies decision | Every consent request, decision, revocation, emergency override, and record read (allowed **and** denied) is recorded in the SHA-256 hash-chained `audit_log`. |
| **Information Disclosure** | Doctor reads records after revocation or outside scope | Central `ConsentService.get_access_context` + `can(..., Action.RECORD_READ, ...)`; revocation immediately invalidates Redis `RecordCache`; ABHA lookup returns initials + masked ID only. |
| **Denial of Service** | Flood of ABHA lookups or emergency overrides | Redis rate limits (`20/minute` on `/patients/lookup`, `5/hour` on `/consents/emergency-override`). |
| **Elevation of Privilege** | Admin reads medical content or unverified doctor uses override | `policy.py` explicitly blocks `Role.ADMIN` from `record`/`fhir_resource`/`checkin`/`ai_message`; `EMERGENCY_OVERRIDE` requires `is_verified_doctor=True`. |

## 2. Prescription Signing

| STRIDE | Threat | Mitigation in Backend |
|---|---|---|
| **Spoofing** | Forged prescription signed by an unverified user or another doctor | Only `is_verified_doctor` with MFA may create/sign; `rx.doctor_id == actor.user_id` enforced; per-doctor Ed25519 keys held in `KeyVaultProtocol` (never plain in DB). |
| **Tampering** | Altering drug, quantity, or `valid_to` after signing | Ed25519 signature covers canonical JSON of `(id, patient_id, doctor_id, valid_from, valid_to, nonce, items)`. Any DB mutation invalidates check #1 (`INVALID_SIGNATURE`). |
| **Repudiation** | Doctor denies issuing a prescription | Nonce + Ed25519 signature + `prescription.signed` entry in hash-chained `audit_log` + public key exposed at `GET /doctors/{id}/public-key`. |
| **Information Disclosure** | QR code leaks patient PHI if photographed | `qr_token` is an opaque random token (`hbqr_<id>_<random>`); contains zero PHI. |
| **Denial of Service** | Repeated signing or infinite course extensions | State machine prevents re-signing (`draft → active` only); extensions require a matching `online` appointment and are capped (`MAX_PRESCRIPTION_EXTENSIONS = 3`). |
| **Elevation of Privilege** | Client sends inflated `total_qty` or refills on antibiotics | Server computes `total_qty` from `frequency * days`, enforces `refills_allowed = 0` on `short_course`, validates against `formulary_drugs`, and blocks allergy conflicts. |

## 3. Pharmacy Scan & Dispense

| STRIDE | Threat | Mitigation in Backend |
|---|---|---|
| **Spoofing** | Unregistered user or patient scans/dispenses QR | `require_roles(Role.PHARMACIST)` + `actor.pharmacy_id is not None` enforced in `can(...)`. |
| **Tampering** | Race condition / concurrent dispenses overselling remaining quantity | Single DB transaction with `SELECT ... FOR UPDATE` row lock + DB `CHECK (remaining_qty >= 0 AND remaining_qty <= total_qty)` + append-only `dispense_ledger` trigger. |
| **Repudiation** | Pharmacist denies dispensing or double-dispenses on retry | `Idempotency-Key` header required (`idempotency_keys` table); `dispense_ledger` is append-only (`REVOKE UPDATE, DELETE` + trigger); `audit_log` records every dispense. |
| **Information Disclosure** | Pharmacy sees full medical history | `POST /pharmacy/verify` returns only prescription ID, status, expiry, and dispensable items. |
| **Denial of Service** | Brute-force QR guessing | `qr_token` has 128+ bits of entropy; Redis rate limit (`30/minute`) on `/pharmacy/verify` and `/pharmacy/dispense`. |
| **Elevation of Privilege** | Dispensing expired, revoked, or completed prescription | 4-step verification runs on both `/verify` and inside the `/dispense` transaction using server UTC time only. |
