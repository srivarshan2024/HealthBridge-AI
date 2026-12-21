export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    request_id?: string;
    details?: Record<string, unknown>;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string;

  constructor(status: number, code: string, message: string, requestId = "-") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://127.0.0.1:8000";

const ACCESS_KEY = "hb_access_token";
const REFRESH_KEY = "hb_refresh_token";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ACCESS_KEY);
}

export function setSessionTokens(accessToken: string, refreshToken?: string): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) {
    window.sessionStorage.setItem(REFRESH_KEY, refreshToken);
  }
  // Set cookie so Next.js middleware can enforce route/role protection
  document.cookie = `${ACCESS_KEY}=${encodeURIComponent(accessToken)}; Path=/; SameSite=Lax; Max-Age=900`;
}

export function clearSessionTokens(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(ACCESS_KEY);
  window.sessionStorage.removeItem(REFRESH_KEY);
  document.cookie = `${ACCESS_KEY}=; Path=/; SameSite=Lax; Max-Age=0`;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  token?: string | null;
  body?: unknown;
  idempotencyKey?: string;
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = "GET", token, body, idempotencyKey, signal } = options;
  const authToken = token !== undefined ? token : getAccessToken();
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 401) {
    clearSessionTokens();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.assign("/login");
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : null;

  if (!res.ok) {
    const err = (data as ApiErrorPayload | null)?.error;
    throw new ApiError(
      res.status,
      err?.code || `HTTP_${res.status}`,
      err?.message || res.statusText || "Request failed",
      err?.request_id || res.headers.get("X-Request-ID") || "-",
    );
  }

  return data as T;
}

// Re-export convenience auth API calls
export interface AuthUser {
  user_id: string;
  role: "patient" | "doctor" | "pharmacist" | "admin";
  name: string;
  abha_masked: string | null;
  aadhaar_verified: boolean;
  mfa_verified: boolean;
  is_verified_doctor: boolean;
  pharmacy_id: string | null;
  status: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  role: string;
  name: string;
}

export async function apiLogin(email: string, password: string, totp?: string) {
  const tok = await apiRequest<TokenResponse>("/api/v1/auth/login", {
    method: "POST",
    token: null,
    body: { email: email.trim(), password, totp: totp?.trim() || undefined },
  });
  setSessionTokens(tok.access_token, tok.refresh_token);
  const me = await apiRequest<AuthUser>("/api/v1/me", { token: tok.access_token });
  return { token: tok.access_token, user: me };
}

export async function apiSignup(payload: {
  name: string;
  email: string;
  password: string;
  phone: string;
  abha_number: string;
  date_of_birth: string;
  blood_group?: string;
  aadhaar_last4?: string;
  aadhaar_otp?: string;
}) {
  return apiRequest<{
    user_id: string;
    role: string;
    abha_masked: string;
    aadhaar_verified: boolean;
  }>("/api/v1/auth/signup", {
    method: "POST",
    token: null,
    body: payload,
  });
}

export async function apiGetMe(token?: string) {
  return apiRequest<AuthUser>("/api/v1/me", { token });
}

export async function apiLogout() {
  const refresh =
    typeof window !== "undefined" ? window.sessionStorage.getItem(REFRESH_KEY) : null;
  if (refresh) {
    try {
      await apiRequest("/api/v1/auth/logout", {
        method: "POST",
        body: { refresh_token: refresh },
      });
    } catch {
      // Ignore network errors on logout
    }
  }
  clearSessionTokens();
}

export interface PatientProfile {
  user_id: string;
  name: string;
  phone: string | null;
  abha_masked: string | null;
  aadhaar_verified: boolean;
  date_of_birth: string;
  blood_group: string | null;
  conditions: string[];
  allergies: string[];
}

export interface RecordItem {
  id: string | null;
  patient_id: string;
  hospital_id: string | null;
  type: string;
  status: string;
  source: string;
  fhir_resource: Record<string, unknown>;
  created_at: string | null;
}

export async function apiGetPatientProfile() {
  return apiRequest<PatientProfile>("/api/v1/patients/me");
}

export async function apiUpdatePatientProfile(payload: {
  blood_group?: string;
  conditions?: string[];
  allergies?: string[];
}) {
  return apiRequest<PatientProfile>("/api/v1/patients/me", {
    method: "PATCH",
    body: payload,
  });
}

export async function apiGetRecords(patientId?: string) {
  const query = patientId ? `?patient_id=${encodeURIComponent(patientId)}` : "";
  return apiRequest<{ items: RecordItem[] }>(`/api/v1/records${query}`);
}

export async function apiLookupPatientByAbha(abha: string) {
  return apiRequest<{
    patient_id: string;
    name_initials: string;
    abha_masked: string;
    status: string;
  }>(`/api/v1/patients/lookup?abha=${encodeURIComponent(abha)}`);
}

export interface DoctorProfileApi {
  user_id: string;
  name: string;
  registry_id: string;
  hospital_id: string;
  hospital_name: string;
  specialty: string;
  verified: boolean;
  verified_at: string | null;
  verification_source: string | null;
}

export async function apiGetDoctorMe() {
  return apiRequest<DoctorProfileApi>("/api/v1/doctors/me");
}

export async function apiListVerifiedDoctors(cursor?: string | null, limit = 20) {
  const params = new URLSearchParams();
  if (cursor) params.set("cursor", cursor);
  params.set("limit", String(limit));
  return apiRequest<{ items: DoctorProfileApi[]; next_cursor: string | null }>(
    `/api/v1/doctors?${params.toString()}`,
  );
}

export interface AppointmentApi {
  id: string;
  patient_id: string;
  doctor_id: string;
  slot: string;
  status: string;
  appointment_type: string;
}

export async function apiListAppointments() {
  return apiRequest<{ items: AppointmentApi[] }>("/api/v1/appointments");
}

export interface ConsentApi {
  id: string;
  patient_id: string;
  requester_id: string;
  scope: string;
  valid_from: string;
  valid_to: string;
  status: string;
  purpose: string;
  created_at: string;
}

export async function apiListConsents() {
  return apiRequest<{ items: ConsentApi[] }>("/api/v1/consents");
}

export async function apiRequestConsent(payload: {
  patient_id: string;
  scope: string;
  purpose: string;
  duration_hours: number;
}) {
  return apiRequest<ConsentApi>("/api/v1/consents/requests", {
    method: "POST",
    body: payload,
  });
}

export async function apiDecideConsent(consentId: string, payload: { decision: "approved" | "denied"; duration_hours: number }) {
  return apiRequest<ConsentApi>(`/api/v1/consents/${consentId}/decide`, {
    method: "POST",
    body: payload,
  });
}

export async function apiRevokeConsent(consentId: string) {
  return apiRequest<ConsentApi>(`/api/v1/consents/${consentId}/revoke`, {
    method: "POST",
  });
}

export interface PrescriptionItemApi {
  id: string;
  drug_code: string;
  dose: string;
  frequency: string;
  total_qty: number;
  remaining_qty: number;
  refills_allowed: number;
  refills_used: number;
  taper_required: boolean;
}

export interface PrescriptionApi {
  id: string;
  patient_id: string;
  doctor_id: string;
  valid_from: string;
  valid_to: string;
  status: string;
  course_type: string;
  signature: string | null;
  qr_token: string | null;
  items: PrescriptionItemApi[];
}

export async function apiListPrescriptions() {
  return apiRequest<{ items: PrescriptionApi[] }>("/api/v1/prescriptions");
}

export async function apiCreatePrescription(payload: {
  patient_id: string;
  course_type: "short_course" | "long_term";
  items: Array<{
    drug_code: string;
    dose: string;
    frequency: string;
    days: number;
    refills_allowed?: number;
  }>;
}) {
  return apiRequest<PrescriptionApi>("/api/v1/prescriptions", {
    method: "POST",
    body: payload,
  });
}

export async function apiSignPrescription(id: string) {
  return apiRequest<PrescriptionApi>(`/api/v1/prescriptions/${id}/sign`, { method: "POST" });
}

export async function apiRevokePrescription(id: string) {
  return apiRequest<PrescriptionApi>(`/api/v1/prescriptions/${id}/revoke`, { method: "POST" });
}

export async function apiExtendPrescription(id: string, payload: { appointment_id: string; extra_days: number; reason: string }) {
  return apiRequest<PrescriptionApi>(`/api/v1/prescriptions/${id}/extend`, {
    method: "POST",
    body: payload,
  });
}

export interface PharmacyVerifyApi {
  valid: boolean;
  reason: string | null;
  prescription_id: string | null;
  status: string | null;
  valid_to: string | null;
  items: Array<{
    id: string;
    drug_code: string;
    dose: string;
    frequency: string;
    total_qty: number;
    remaining_qty: number;
  }>;
}

export async function apiPharmacyVerify(qrToken: string) {
  return apiRequest<PharmacyVerifyApi>("/api/v1/pharmacy/verify", {
    method: "POST",
    body: { qr_token: qrToken },
  });
}

export async function apiPharmacyDispense(payload: {
  qr_token: string;
  item_id: string;
  qty: number;
  idempotencyKey: string;
}) {
  return apiRequest<{
    ledger_id: string;
    prescription_id: string;
    item_id: string;
    qty_dispensed: number;
    remaining_qty: number;
    prescription_status: string;
    dispensed_at: string;
  }>("/api/v1/pharmacy/dispense", {
    method: "POST",
    body: { qr_token: payload.qr_token, item_id: payload.item_id, qty: payload.qty },
    idempotencyKey: payload.idempotencyKey,
  });
}

export async function apiPharmacyLedger() {
  return apiRequest<{
    items: Array<{
      ledger_id: string;
      item_id: string;
      pharmacy_id: string;
      qty: number;
      dispensed_at: string;
    }>;
  }>("/api/v1/pharmacy/ledger");
}

export async function apiAdminMetrics() {
  return apiRequest<{
    total_users: number;
    verified_doctors: number;
    pending_doctors: number;
    active_consents: number;
    active_prescriptions: number;
    total_dispenses: number;
    pending_overrides: number;
  }>("/api/v1/admin/metrics");
}

export async function apiAdminUsers() {
  return apiRequest<{ items: Array<{ id: string; role: string; name: string; abha_masked: string | null; status: string }> }>(
    "/api/v1/admin/users",
  );
}

export async function apiAdminUpdateUserStatus(userId: string, status: "active" | "suspended") {
  return apiRequest<{ id: string; role: string; name: string; abha_masked: string | null; status: string }>(
    `/api/v1/admin/users/${userId}/status`,
    { method: "PATCH", body: { status } },
  );
}

export async function apiAdminVerificationQueue() {
  return apiRequest<{
    items: Array<{ doctor_id: string; name: string; registry_id: string; hospital_id: string; specialty: string; created_at: string }>;
  }>("/api/v1/admin/verification-queue");
}

export async function apiAdminHospitals() {
  return apiRequest<{ items: Array<{ id: string; name: string; code: string; city: string; is_active: boolean }> }>(
    "/api/v1/admin/hospitals",
  );
}

export async function apiAdminPharmacies() {
  return apiRequest<{ items: Array<{ id: string; name: string; license_number: string; city: string; is_active: boolean }> }>(
    "/api/v1/admin/pharmacies",
  );
}

export async function apiAdminCreatePharmacy(payload: { name: string; license_number: string; city: string }) {
  return apiRequest<{ id: string; name: string; license_number: string; city: string; is_active: boolean }>(
    "/api/v1/admin/pharmacies",
    { method: "POST", body: payload },
  );
}

export async function apiAdminCreateDoctor(payload: {
  name: string;
  email: string;
  password: string;
  registry_id: string;
  hospital_id: string;
  specialty: string;
  verified?: boolean;
}) {
  return apiRequest<{ id: string; role: string; name: string; abha_masked: string | null; status: string }>(
    "/api/v1/admin/users/doctors",
    { method: "POST", body: payload },
  );
}

export async function apiAdminCreatePharmacist(payload: { name: string; email: string; password: string; pharmacy_id: string }) {
  return apiRequest<{ id: string; role: string; name: string; abha_masked: string | null; status: string }>(
    "/api/v1/admin/users/pharmacists",
    { method: "POST", body: payload },
  );
}

export async function apiAdminEmergencyOverrides() {
  return apiRequest<{
    items: Array<{ id: string; doctor_id: string; patient_id: string; reason_code: string; justification: string; valid_until: string; review_status: string }>;
  }>("/api/v1/admin/emergency-overrides");
}

export async function apiAdminVerifyDoctor(doctorId: string) {
  return apiRequest<{ user_id: string; registry_id: string; verified: boolean; verified_at: string | null; verification_source: string | null }>(
    `/api/v1/doctors/${doctorId}/verify`,
    { method: "POST" },
  );
}
