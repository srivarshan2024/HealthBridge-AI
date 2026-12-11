import { apiRequest } from "./api-client";
import { getStoredAccessToken, type PortalRole } from "./auth-context";
import type {
  DoctorClinicalNote,
  DoctorPrescription,
  PatientAccessEvent,
  PatientAccessRequest,
  PatientAppointment,
  PatientCheckIn,
  PatientConsent,
  PharmacyDispensingTransaction,
} from "@/components/patient/patient-demo-context";

interface ConsentApiItem {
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

interface AppointmentApiItem {
  id: string;
  patient_id: string;
  doctor_id: string;
  slot: string;
  status: string;
  appointment_type: string;
}

interface CheckinSummaryApi {
  recent_checkins: Array<{
    date: string;
    mood: string;
    took_medicine: boolean;
    symptoms: string[];
  }>;
}

interface AccessHistoryApi {
  items: Array<{
    audit_id: string;
    actor_id: string;
    actor_name: string;
    hospital_name: string | null;
    action: string;
    resource: string;
    at: string;
  }>;
}

export function detectPortalRole(): PortalRole {
  if (typeof window === "undefined") return "patient";
  const path = window.location.pathname;
  if (path.startsWith("/doctor")) return "doctor";
  if (path.startsWith("/pharmacy")) return "pharmacist";
  if (path.startsWith("/admin")) return "admin";
  return "patient";
}

export async function getPortalToken(_role?: PortalRole): Promise<string> {
  const token = getStoredAccessToken();
  if (!token) {
    throw new Error("Please sign in at /login");
  }
  return token;
}

export async function fetchLivePatientState(): Promise<{
  accessRequests: PatientAccessRequest[];
  consents: PatientConsent[];
  accessHistory: PatientAccessEvent[];
  appointments: PatientAppointment[];
  checkIns: PatientCheckIn[];
} | null> {
  try {
    const role = detectPortalRole();
    const token = await getPortalToken(role);

    const [consentsRes, apptsRes] = await Promise.all([
      apiRequest<{ items: ConsentApiItem[] }>("/api/v1/consents", { token }),
      apiRequest<{ items: AppointmentApiItem[] }>("/api/v1/appointments", { token }),
    ]);

    const accessRequests: PatientAccessRequest[] = consentsRes.items.map((c) => ({
      id: c.id,
      patientId: c.patient_id,
      patientName: "Aarav Demo",
      doctorId: c.requester_id,
      doctor: "Verified Doctor",
      specialty: "Internal Medicine",
      scope: c.scope.split(",").map((s) => s.trim()),
      reason: c.purpose,
      submittedAt: c.created_at,
      status:
        c.status === "approved"
          ? "approved"
          : c.status === "denied"
            ? "declined"
            : "pending",
      respondedAt: c.status === "pending" ? null : c.created_at,
      grantId: c.status === "approved" ? c.id : null,
    }));

    const consents: PatientConsent[] = consentsRes.items
      .filter((c) => c.status === "approved" || c.status === "revoked")
      .map((c) => ({
        id: c.id,
        requestId: c.id,
        patientId: c.patient_id,
        patientName: "Aarav Demo",
        doctorId: c.requester_id,
        doctor: "Verified Doctor",
        scope: c.scope.split(",").map((s) => s.trim()),
        grantedAt: c.valid_from,
        expiresAt: c.valid_to,
        status: c.status === "approved" ? "active" : "revoked",
        revokedAt: c.status === "revoked" ? c.valid_to : null,
      }));

    const appointments: PatientAppointment[] = apptsRes.items
      .filter((a) => a.status !== "cancelled")
      .map((a) => {
        const dt = new Date(a.slot);
        return {
          id: a.id,
          doctorId: a.doctor_id,
          doctor: "Dr. Ananya Demo",
          specialty: "Internal Medicine",
          location: a.appointment_type === "online" ? "Online Video Consultation" : "Lotus Demo General Hospital",
          date: dt.toISOString().slice(0, 10),
          time: dt.toISOString().slice(11, 16),
        };
      });

    let accessHistory: PatientAccessEvent[] = [];
    let checkIns: PatientCheckIn[] = [];

    if (role === "patient") {
      const [histRes, ciRes] = await Promise.all([
        apiRequest<AccessHistoryApi>("/api/v1/patients/me/access-history", { token }),
        apiRequest<CheckinSummaryApi>("/api/v1/checkins/summary", { token }),
      ]);
      accessHistory = histRes.items.map((h) => ({
        id: h.audit_id,
        consentId: h.resource,
        accessor: h.hospital_name ? `${h.actor_name} (${h.hospital_name})` : h.actor_name,
        record: h.action,
        accessedAt: h.at,
      }));
      checkIns = ciRes.recent_checkins.map((ci, idx) => ({
        id: `ci-${ci.date}-${idx}`,
        date: ci.date,
        createdAt: `${ci.date}T09:00:00.000Z`,
        mood: ci.mood === "good" ? "Great" : ci.mood === "okay" ? "Okay" : "Low",
        energy: ci.took_medicine ? 4 : 2,
        sleepQuality: ci.mood === "good" ? "Restful" : "Fair",
      }));
    }

    return { accessRequests, consents, accessHistory, appointments, checkIns };
  } catch {
    return null;
  }
}

export async function pushConsentDecision(
  consentId: string,
  decision: "approved" | "denied",
  durationHours: number,
): Promise<void> {
  try {
    const token = await getPortalToken("patient");
    await apiRequest(`/api/v1/consents/${consentId}/decide`, {
      method: "POST",
      token,
      body: { decision, duration_hours: Math.min(durationHours, 168) },
    });
  } catch {
    // Non-UUID starter IDs remain in-memory
  }
}

export async function pushConsentRevoke(consentId: string): Promise<void> {
  try {
    const token = await getPortalToken("patient");
    await apiRequest(`/api/v1/consents/${consentId}/revoke`, {
      method: "POST",
      token,
    });
  } catch {
    // Non-UUID starter IDs remain in-memory
  }
}

export async function pushCheckIn(mood: "Great" | "Okay" | "Low", tookMedicine: boolean): Promise<void> {
  try {
    const token = await getPortalToken("patient");
    await apiRequest("/api/v1/checkins", {
      method: "POST",
      token,
      body: {
        mood: mood === "Great" ? "good" : mood === "Okay" ? "okay" : "poor",
        took_medicine: tookMedicine,
        symptoms: [],
      },
    });
  } catch {
    // Ignore duplicate today 409 in UI demo flow
  }
}

interface PrescriptionApiItem {
  id: string;
  drug_code: string;
  dose: string;
  frequency: string;
  total_qty: number;
  remaining_qty: number;
}

interface PrescriptionApi {
  id: string;
  patient_id: string;
  doctor_id: string;
  valid_from: string;
  valid_to: string;
  status: string;
  qr_token: string | null;
  items: PrescriptionApiItem[];
}

export async function fetchLivePrescriptions(): Promise<DoctorPrescription[] | null> {
  try {
    const role = detectPortalRole();
    if (role !== "patient" && role !== "doctor") return null;
    const token = await getPortalToken(role);
    const res = await apiRequest<{ items: PrescriptionApi[] }>("/api/v1/prescriptions", { token });
    return res.items.map((rx) => {
      const first = rx.items[0];
      const mappedStatus =
        rx.status === "active" || rx.status === "partly_dispensed" || rx.status === "completed"
          ? "signed-demo"
          : rx.status === "revoked"
            ? "revoked-demo"
            : "draft";
      return {
        id: rx.id,
        patientId: rx.patient_id,
        patientName: "Demo Patient",
        doctorId: rx.doctor_id,
        doctorName: "Dr. Ananya Demo",
        medicine: first ? first.drug_code : "AMLO5",
        dosage: first ? first.dose : "1 tab",
        frequency: first ? first.frequency : "OD",
        durationDays: 5,
        quantity: first ? first.total_qty : 1,
        validUntil: rx.valid_to.slice(0, 10),
        instructions: rx.qr_token ? `QR: ${rx.qr_token}` : "Draft prescription",
        status: mappedStatus,
        statusHistory: [{ status: mappedStatus, updatedAt: rx.valid_from }],
        createdAt: rx.valid_from,
        updatedAt: rx.valid_from,
        signedAt: mappedStatus === "signed-demo" ? rx.valid_from : null,
      };
    });
  } catch {
    return null;
  }
}

export async function fetchLivePharmacyLedger(): Promise<PharmacyDispensingTransaction[] | null> {
  try {
    const role = detectPortalRole();
    if (role !== "pharmacist") return null;
    const token = await getPortalToken("pharmacist");
    const res = await apiRequest<{
      items: Array<{
        ledger_id: string;
        item_id: string;
        pharmacy_id: string;
        qty: number;
        dispensed_at: string;
      }>;
    }>("/api/v1/pharmacy/ledger", { token });
    return res.items.map((row) => ({
      id: row.ledger_id,
      prescriptionId: row.item_id,
      patientId: row.pharmacy_id,
      medicine: "Dispensed Item",
      quantity: row.qty,
      remainingAfter: 0,
      occurredAt: row.dispensed_at,
      kind: "partial-demo",
    }));
  } catch {
    return null;
  }
}

export async function pushConsentRequest(
  patientId: string,
  scope: string[],
  purpose: string,
): Promise<void> {
  try {
    const token = await getPortalToken("doctor");
    await apiRequest("/api/v1/consents/requests", {
      method: "POST",
      token,
      body: {
        patient_id: patientId,
        scope: scope.join(",") || "records:read",
        purpose,
        duration_hours: 24,
      },
    });
  } catch {
    // Non-UUID starter IDs remain in-memory
  }
}

export async function pushDoctorNote(note: Omit<DoctorClinicalNote, "id" | "createdAt" | "updatedAt">): Promise<void> {
  try {
    const token = await getPortalToken("doctor");
    await apiRequest("/api/v1/records", {
      method: "POST",
      token,
      body: {
        patient_id: note.patientId,
        fhir_resource: {
          resourceType: "DocumentReference",
          status: "current",
          description: `${note.title}: ${note.content}`,
          content: [{ attachment: { contentType: "text/plain", title: note.title } }],
        },
      },
    });
  } catch {
    // Non-UUID starter IDs remain in-memory
  }
}

export async function pushPrescriptionTransition(
  prescriptionId: string,
  action: "sign" | "revoke",
): Promise<void> {
  try {
    const token = await getPortalToken("doctor");
    await apiRequest(`/api/v1/prescriptions/${prescriptionId}/${action}`, {
      method: "POST",
      token,
    });
  } catch {
    // Non-UUID starter IDs remain in-memory
  }
}

export async function pushVerifyQrToken(qrToken: string) {
  const token = await getPortalToken("pharmacist");
  return apiRequest<{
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
  }>("/api/v1/pharmacy/verify", {
    method: "POST",
    token,
    body: { qr_token: qrToken },
  });
}

export async function pushPharmacyDispense(
  qrToken: string,
  itemId: string,
  qty: number,
  idempotencyKey: string,
) {
  const token = await getPortalToken("pharmacist");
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
    token,
    idempotencyKey,
    body: { qr_token: qrToken, item_id: itemId, qty },
  });
}
