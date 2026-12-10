"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const STORAGE_KEY = "healthbridge.demo.v3";
const PREVIOUS_STORAGE_KEY = "healthbridge.demo.v2";
const LEGACY_STORAGE_KEY = "healthbridge.patient-demo.v1";
export const DEMO_TODAY = "2026-12-09";
export const PRESCRIPTION_CONSENT_SCOPE = "Prescription sharing · Demo";
const DEMO_PATIENT_ID = "DEMO-PT-201";
const DEMO_PATIENT_NAME = "Alex Morgan";
const DEMO_DOCTOR_ID = "doctor-maya-chen";
const DEMO_DOCTOR_NAME = "Dr. Maya Chen";

export type AccessRequestStatus = "pending" | "approved" | "declined";
export type ConsentDurationDays = 1 | 7 | 30 | 90;
export type ConsentStatus = "active" | "revoked";

export type PatientAccessRequest = {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctor: string;
  specialty: string;
  scope: string[];
  reason: string;
  submittedAt: string;
  status: AccessRequestStatus;
  respondedAt: string | null;
  grantId: string | null;
};

export type PatientConsent = {
  id: string;
  requestId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctor: string;
  scope: string[];
  grantedAt: string;
  expiresAt: string;
  status: ConsentStatus;
  revokedAt: string | null;
};

export type PatientAccessEvent = {
  id: string;
  consentId: string;
  accessor: string;
  record: string;
  accessedAt: string;
};

export type PatientAppointment = {
  id: string;
  doctorId: string;
  doctor: string;
  specialty: string;
  location: string;
  date: string;
  time: string;
};

export type PatientCheckIn = {
  id: string;
  date: string;
  createdAt: string;
  mood: "Great" | "Okay" | "Low";
  energy: number;
  sleepQuality: "Restful" | "Fair" | "Poor";
};

export type DoctorClinicalNote = {
  id: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type DoctorPrescriptionStatus =
  | "draft"
  | "pending-review"
  | "signed-demo"
  | "discontinued"
  | "revoked-demo";

export type DoctorPrescriptionEvent = {
  status: DoctorPrescriptionStatus;
  updatedAt: string;
};

export type DoctorPrescription = {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  medicine: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  validUntil: string;
  instructions: string;
  status: DoctorPrescriptionStatus;
  statusHistory: DoctorPrescriptionEvent[];
  createdAt: string;
  updatedAt: string;
  signedAt: string | null;
};

export type DoctorTreatmentExtension = {
  id: string;
  prescriptionId: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  durationDays: number;
  reason: string;
  status: "pending-review-demo";
  createdAt: string;
};

export type PharmacyDispensingTransaction = {
  id: string;
  prescriptionId: string;
  patientId: string;
  medicine: string;
  quantity: number;
  remainingAfter: number;
  occurredAt: string;
  kind: "partial-demo" | "complete-demo";
};

type PatientDemoState = {
  version: 3;
  accessRequests: PatientAccessRequest[];
  consents: PatientConsent[];
  accessHistory: PatientAccessEvent[];
  appointments: PatientAppointment[];
  checkIns: PatientCheckIn[];
  doctorNotes: DoctorClinicalNote[];
  doctorPrescriptions: DoctorPrescription[];
  treatmentExtensions: DoctorTreatmentExtension[];
  pharmacyTransactions: PharmacyDispensingTransaction[];
};

type VersionTwoPatientDemoState = Omit<
  PatientDemoState,
  "version" | "doctorPrescriptions" | "pharmacyTransactions"
> & {
  version: 2;
  doctorPrescriptions: Array<
    Omit<DoctorPrescription, "quantity" | "validUntil" | "status"> & {
      status: Exclude<DoctorPrescriptionStatus, "revoked-demo">;
    }
  >;
};

type LegacyAccessRequest = Omit<
  PatientAccessRequest,
  "patientId" | "patientName" | "doctorId"
> &
  Partial<
    Pick<PatientAccessRequest, "patientId" | "patientName" | "doctorId">
  >;

type LegacyConsent = Omit<
  PatientConsent,
  "patientId" | "patientName" | "doctorId"
> &
  Partial<Pick<PatientConsent, "patientId" | "patientName" | "doctorId">>;

type LegacyPatientDemoState = {
  version: 1;
  accessRequests: LegacyAccessRequest[];
  consents: LegacyConsent[];
  accessHistory: PatientAccessEvent[];
  appointments: PatientAppointment[];
  checkIns: PatientCheckIn[];
};

type PatientDemoContextValue = {
  state: PatientDemoState;
  isReady: boolean;
  storageNotice: string | null;
  respondToAccessRequest: (
    requestId: string,
    decision: "approve" | "decline",
    durationDays?: ConsentDurationDays,
  ) => void;
  revokeConsent: (consentId: string) => void;
  addAppointment: (appointment: PatientAppointment) => void;
  addCheckIn: (checkIn: PatientCheckIn) => void;
  requestPatientAccess: (request: {
    patientId: string;
    patientName: string;
    doctorId: string;
    doctor: string;
    specialty: string;
    scope: string[];
    reason: string;
  }) => void;
  saveDoctorNote: (
    note: Omit<DoctorClinicalNote, "id" | "createdAt" | "updatedAt"> & {
      id?: string;
    },
  ) => string | null;
  createDoctorPrescription: (
    prescription: Omit<
      DoctorPrescription,
      "id" | "status" | "statusHistory" | "createdAt" | "updatedAt" | "signedAt"
    >,
  ) => string | null;
  transitionDoctorPrescription: (
    prescriptionId: string,
    status: DoctorPrescriptionStatus,
  ) => void;
  requestTreatmentExtension: (
    extension: Omit<
      DoctorTreatmentExtension,
      "id" | "status" | "createdAt"
    >,
  ) => string | null;
  recordPharmacyDispensing: (
    prescriptionId: string,
    quantity: number,
  ) => string | null;
};

const initialState: PatientDemoState = {
  version: 3,
  accessRequests: [
    {
      id: "request-demo-001",
      patientId: DEMO_PATIENT_ID,
      patientName: DEMO_PATIENT_NAME,
      doctorId: "doctor-samira-nair",
      doctor: "Dr. Samira Nair",
      specialty: "Wellbeing · Sample provider",
      scope: ["Visit summaries", "Wellness notes"],
      reason: "Sample request to review shared visit context.",
      submittedAt: "2026-12-08T09:30:00.000Z",
      status: "pending",
      respondedAt: null,
      grantId: null,
    },
    {
      id: "request-demo-002",
      patientId: DEMO_PATIENT_ID,
      patientName: DEMO_PATIENT_NAME,
      doctorId: "doctor-ethan-brooks",
      doctor: "Dr. Ethan Brooks",
      specialty: "Family medicine · Sample provider",
      scope: ["Visit summaries", "Medication list"],
      reason: "Fictional request for a sample care-planning demonstration.",
      submittedAt: "2026-12-09T08:15:00.000Z",
      status: "pending",
      respondedAt: null,
      grantId: null,
    },
  ],
  consents: [
    {
      id: "consent-demo-active-001",
      requestId: "request-demo-prior",
      patientId: DEMO_PATIENT_ID,
      patientName: DEMO_PATIENT_NAME,
      doctorId: "doctor-priya-singh",
      doctor: "Dr. Priya Singh",
      scope: ["Visit summaries", "Lab report placeholders"],
      grantedAt: "2026-12-01T10:00:00.000Z",
      expiresAt: "2027-01-08T10:00:00.000Z",
      status: "active",
      revokedAt: null,
    },
    {
      id: "consent-demo-expired-doctor-001",
      requestId: "request-demo-expired-001",
      patientId: DEMO_PATIENT_ID,
      patientName: DEMO_PATIENT_NAME,
      doctorId: DEMO_DOCTOR_ID,
      doctor: DEMO_DOCTOR_NAME,
      scope: ["Visit summaries"],
      grantedAt: "2026-12-01T10:00:00.000Z",
      expiresAt: "2026-12-08T10:00:00.000Z",
      status: "active",
      revokedAt: null,
    },
  ],
  accessHistory: [
    {
      id: "access-demo-001",
      consentId: "consent-demo-active-001",
      accessor: "Dr. Priya Singh",
      record: "Wellness visit summary",
      accessedAt: "2026-12-08T15:35:00.000Z",
    },
    {
      id: "access-demo-002",
      consentId: "consent-demo-active-001",
      accessor: "Dr. Priya Singh",
      record: "Routine blood panel",
      accessedAt: "2026-12-06T12:10:00.000Z",
    },
  ],
  appointments: [
    {
      id: "appointment-demo-001",
      doctorId: "doctor-maya-chen",
      doctor: "Dr. Maya Chen",
      specialty: "Primary care · Sample provider",
      location: "In-person · Demo appointment",
      date: "2026-12-15",
      time: "10:30 AM",
    },
  ],
  checkIns: [
    {
      id: "check-in-demo-001",
      date: "2026-12-08",
      createdAt: "2026-12-08T17:00:00.000Z",
      mood: "Okay",
      energy: 3,
      sleepQuality: "Fair",
    },
    {
      id: "check-in-demo-002",
      date: "2026-12-07",
      createdAt: "2026-12-07T17:15:00.000Z",
      mood: "Great",
      energy: 4,
      sleepQuality: "Restful",
    },
  ],
  doctorNotes: [],
  doctorPrescriptions: [],
  treatmentExtensions: [],
  pharmacyTransactions: [],
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isValidDateOnlyString(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isAccessRequest(value: unknown): value is LegacyAccessRequest {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    (value.patientId === undefined || typeof value.patientId === "string") &&
    (value.patientName === undefined ||
      typeof value.patientName === "string") &&
    (value.doctorId === undefined || typeof value.doctorId === "string") &&
    typeof value.doctor === "string" &&
    typeof value.specialty === "string" &&
    isStringArray(value.scope) &&
    typeof value.reason === "string" &&
    typeof value.submittedAt === "string" &&
    (value.status === "pending" ||
      value.status === "approved" ||
      value.status === "declined") &&
    (value.respondedAt === null || typeof value.respondedAt === "string") &&
    (value.grantId === null || typeof value.grantId === "string")
  );
}

function isCurrentAccessRequest(
  value: unknown,
): value is PatientAccessRequest {
  return (
    isAccessRequest(value) &&
    typeof value.patientId === "string" &&
    typeof value.patientName === "string" &&
    typeof value.doctorId === "string"
  );
}

function isConsent(value: unknown): value is LegacyConsent {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.requestId === "string" &&
    (value.patientId === undefined || typeof value.patientId === "string") &&
    (value.patientName === undefined ||
      typeof value.patientName === "string") &&
    (value.doctorId === undefined || typeof value.doctorId === "string") &&
    typeof value.doctor === "string" &&
    isStringArray(value.scope) &&
    typeof value.grantedAt === "string" &&
    typeof value.expiresAt === "string" &&
    (value.status === "active" || value.status === "revoked") &&
    (value.revokedAt === null || typeof value.revokedAt === "string")
  );
}

function isCurrentConsent(value: unknown): value is PatientConsent {
  return (
    isConsent(value) &&
    typeof value.patientId === "string" &&
    typeof value.patientName === "string" &&
    typeof value.doctorId === "string"
  );
}

function isAccessEvent(value: unknown): value is PatientAccessEvent {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.consentId === "string" &&
    typeof value.accessor === "string" &&
    typeof value.record === "string" &&
    typeof value.accessedAt === "string"
  );
}

function isAppointment(value: unknown): value is PatientAppointment {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.doctorId === "string" &&
    typeof value.doctor === "string" &&
    typeof value.specialty === "string" &&
    typeof value.location === "string" &&
    typeof value.date === "string" &&
    typeof value.time === "string"
  );
}

function isCheckIn(value: unknown): value is PatientCheckIn {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.date === "string" &&
    typeof value.createdAt === "string" &&
    (value.mood === "Great" || value.mood === "Okay" || value.mood === "Low") &&
    typeof value.energy === "number" &&
    value.energy >= 1 &&
    value.energy <= 5 &&
    (value.sleepQuality === "Restful" ||
      value.sleepQuality === "Fair" ||
      value.sleepQuality === "Poor")
  );
}

function isDoctorNote(value: unknown): value is DoctorClinicalNote {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.patientId === "string" &&
    typeof value.doctorId === "string" &&
    typeof value.doctorName === "string" &&
    typeof value.title === "string" &&
    typeof value.content === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

function isPrescriptionStatus(
  value: unknown,
): value is DoctorPrescriptionStatus {
  return (
    value === "draft" ||
    value === "pending-review" ||
    value === "signed-demo" ||
    value === "discontinued" ||
    value === "revoked-demo"
  );
}

function isDoctorPrescription(
  value: unknown,
): value is DoctorPrescription {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.patientId === "string" &&
    typeof value.patientName === "string" &&
    typeof value.doctorId === "string" &&
    typeof value.doctorName === "string" &&
    typeof value.medicine === "string" &&
    typeof value.dosage === "string" &&
    typeof value.frequency === "string" &&
    typeof value.durationDays === "number" &&
    Number.isFinite(value.durationDays) &&
    value.durationDays > 0 &&
    typeof value.quantity === "number" &&
    Number.isInteger(value.quantity) &&
    value.quantity > 0 &&
    isValidDateOnlyString(value.validUntil) &&
    typeof value.instructions === "string" &&
    isPrescriptionStatus(value.status) &&
    Array.isArray(value.statusHistory) &&
    value.statusHistory.every(
      (item) =>
        isObject(item) &&
        isPrescriptionStatus(item.status) &&
        typeof item.updatedAt === "string",
    ) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string" &&
    (value.signedAt === null || typeof value.signedAt === "string")
  );
}

function isVersionTwoDoctorPrescription(
  value: unknown,
): value is VersionTwoPatientDemoState["doctorPrescriptions"][number] {
  if (!isObject(value)) return false;
  return isDoctorPrescription({
    ...value,
    quantity: 1,
    validUntil: DEMO_TODAY,
    status: value.status === "revoked-demo" ? "discontinued" : value.status,
    statusHistory: Array.isArray(value.statusHistory)
      ? value.statusHistory.map((event) =>
          isObject(event) && event.status === "revoked-demo"
            ? { ...event, status: "discontinued" }
            : event,
        )
      : value.statusHistory,
  });
}

function isPharmacyDispensingTransaction(
  value: unknown,
): value is PharmacyDispensingTransaction {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.prescriptionId === "string" &&
    typeof value.patientId === "string" &&
    typeof value.medicine === "string" &&
    typeof value.quantity === "number" &&
    Number.isInteger(value.quantity) &&
    value.quantity > 0 &&
    typeof value.remainingAfter === "number" &&
    Number.isInteger(value.remainingAfter) &&
    value.remainingAfter >= 0 &&
    typeof value.occurredAt === "string" &&
    (value.kind === "partial-demo" || value.kind === "complete-demo")
  );
}

function isTreatmentExtension(
  value: unknown,
): value is DoctorTreatmentExtension {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.prescriptionId === "string" &&
    typeof value.patientId === "string" &&
    typeof value.doctorId === "string" &&
    typeof value.doctorName === "string" &&
    typeof value.durationDays === "number" &&
    Number.isFinite(value.durationDays) &&
    value.durationDays > 0 &&
    typeof value.reason === "string" &&
    value.status === "pending-review-demo" &&
    typeof value.createdAt === "string"
  );
}

function isLegacyPatientDemoState(
  value: unknown,
): value is LegacyPatientDemoState {
  if (!isObject(value) || value.version !== 1) return false;
  return (
    Array.isArray(value.accessRequests) &&
    value.accessRequests.every(isAccessRequest) &&
    Array.isArray(value.consents) &&
    value.consents.every(isConsent) &&
    Array.isArray(value.accessHistory) &&
    value.accessHistory.every(isAccessEvent) &&
    Array.isArray(value.appointments) &&
    value.appointments.every(isAppointment) &&
    Array.isArray(value.checkIns) &&
    value.checkIns.every(isCheckIn)
  );
}

function isPatientDemoState(value: unknown): value is PatientDemoState {
  if (!isObject(value) || value.version !== 3) return false;
  return (
    Array.isArray(value.accessRequests) &&
    value.accessRequests.every(isCurrentAccessRequest) &&
    Array.isArray(value.consents) &&
    value.consents.every(isCurrentConsent) &&
    Array.isArray(value.accessHistory) &&
    value.accessHistory.every(isAccessEvent) &&
    Array.isArray(value.appointments) &&
    value.appointments.every(isAppointment) &&
    Array.isArray(value.checkIns) &&
    value.checkIns.every(isCheckIn) &&
    Array.isArray(value.doctorNotes) &&
    value.doctorNotes.every(isDoctorNote) &&
    Array.isArray(value.doctorPrescriptions) &&
    value.doctorPrescriptions.every(isDoctorPrescription) &&
    Array.isArray(value.treatmentExtensions) &&
    value.treatmentExtensions.every(isTreatmentExtension) &&
    Array.isArray(value.pharmacyTransactions) &&
    value.pharmacyTransactions.every(isPharmacyDispensingTransaction)
  );
}

function isVersionTwoPatientDemoState(
  value: unknown,
): value is VersionTwoPatientDemoState {
  if (!isObject(value) || value.version !== 2) return false;
  return (
    Array.isArray(value.accessRequests) &&
    value.accessRequests.every(isCurrentAccessRequest) &&
    Array.isArray(value.consents) &&
    value.consents.every(isCurrentConsent) &&
    Array.isArray(value.accessHistory) &&
    value.accessHistory.every(isAccessEvent) &&
    Array.isArray(value.appointments) &&
    value.appointments.every(isAppointment) &&
    Array.isArray(value.checkIns) &&
    value.checkIns.every(isCheckIn) &&
    Array.isArray(value.doctorNotes) &&
    value.doctorNotes.every(isDoctorNote) &&
    Array.isArray(value.doctorPrescriptions) &&
    value.doctorPrescriptions.every(isVersionTwoDoctorPrescription) &&
    Array.isArray(value.treatmentExtensions) &&
    value.treatmentExtensions.every(isTreatmentExtension)
  );
}

function migrateVersionTwoState(
  previous: VersionTwoPatientDemoState,
): PatientDemoState {
  return {
    ...previous,
    version: 3,
    doctorPrescriptions: previous.doctorPrescriptions.map((prescription) => ({
      ...prescription,
      quantity: 30,
      validUntil: DEMO_TODAY,
    })),
    pharmacyTransactions: [],
  };
}

function migrateLegacyState(
  legacy: LegacyPatientDemoState,
): VersionTwoPatientDemoState {
  return {
    version: 2,
    accessRequests: legacy.accessRequests.map((request) => ({
      ...request,
      patientId: request.patientId ?? DEMO_PATIENT_ID,
      patientName: request.patientName ?? DEMO_PATIENT_NAME,
      doctorId:
        request.doctorId ??
        (request.doctor === DEMO_DOCTOR_NAME
          ? DEMO_DOCTOR_ID
          : `demo-${request.doctor.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`),
    })),
    consents: legacy.consents.map((consent) => ({
      ...consent,
      patientId: consent.patientId ?? DEMO_PATIENT_ID,
      patientName: consent.patientName ?? DEMO_PATIENT_NAME,
      doctorId:
        consent.doctorId ??
        (consent.doctor === DEMO_DOCTOR_NAME
          ? DEMO_DOCTOR_ID
          : `demo-${consent.doctor.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`),
    })),
    accessHistory: legacy.accessHistory,
    appointments: legacy.appointments,
    checkIns: legacy.checkIns,
    doctorNotes: [],
    doctorPrescriptions: [],
    treatmentExtensions: [],
  };
}

const PatientDemoContext = createContext<PatientDemoContextValue | null>(null);

type PatientDemoSnapshot = {
  state: PatientDemoState;
  isReady: boolean;
  storageNotice: string | null;
};

const serverSnapshot: PatientDemoSnapshot = {
  state: initialState,
  isReady: false,
  storageNotice: null,
};

let snapshot = serverSnapshot;
let initialized = false;
let persistenceAvailable = true;
const listeners = new Set<() => void>();

function notifySubscribers() {
  listeners.forEach((listener) => listener());
}

function persistSnapshot() {
  if (!persistenceAvailable || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot.state));
  } catch {
    persistenceAvailable = false;
    snapshot = {
      ...snapshot,
      storageNotice:
        "Browser storage could not save demo changes. Changes will remain in memory for this visit only.",
    };
  }
}

function updateDemoState(
  update: (current: PatientDemoState) => PatientDemoState,
) {
  const nextState = update(snapshot.state);
  if (nextState === snapshot.state) return;
  snapshot = { ...snapshot, state: nextState };
  persistSnapshot();
  notifySubscribers();
}

function initializeDemoStore() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  let state = initialState;
  let notice: string | null = null;
  let shouldPersist = true;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (isPatientDemoState(parsed)) {
        state = parsed;
      } else {
        shouldPersist = false;
        notice =
          "Saved demo data could not be validated. This visit is using fictional starter data and will not overwrite the saved value.";
      }
    } else {
      const previousStored = window.localStorage.getItem(PREVIOUS_STORAGE_KEY);
      if (previousStored) {
        const parsedPrevious: unknown = JSON.parse(previousStored);
        if (isVersionTwoPatientDemoState(parsedPrevious)) {
          state = migrateVersionTwoState(parsedPrevious);
        } else {
          shouldPersist = false;
          notice =
            "Saved demo data could not be upgraded safely. This visit is using fictional starter data and will not overwrite the saved value.";
        }
      } else {
        const legacyStored = window.localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyStored) {
          const parsedLegacy: unknown = JSON.parse(legacyStored);
          if (isLegacyPatientDemoState(parsedLegacy)) {
            state = migrateVersionTwoState(migrateLegacyState(parsedLegacy));
          } else {
            shouldPersist = false;
            notice =
              "Saved demo data could not be migrated safely. This visit is using fictional starter data and will not overwrite the saved value.";
          }
        }
      }
    }
  } catch {
    shouldPersist = false;
    notice =
      "Browser storage is unavailable or unreadable. Changes will remain in memory for this visit only.";
  }

  persistenceAvailable = shouldPersist;
  snapshot = { state, isReady: true, storageNotice: notice };
  if (persistenceAvailable) persistSnapshot();
  notifySubscribers();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

function getServerSnapshot() {
  return serverSnapshot;
}

function respondToAccessRequest(
  requestId: string,
  decision: "approve" | "decline",
  durationDays?: ConsentDurationDays,
) {
  if (
    decision === "approve" &&
    durationDays !== 1 &&
    durationDays !== 7 &&
    durationDays !== 30 &&
    durationDays !== 90
  ) {
    return;
  }
  const respondedAt = `${DEMO_TODAY}T12:00:00.000Z`;
  const expiresAt =
    decision === "approve" && durationDays !== undefined
      ? (() => {
          const date = new Date(`${DEMO_TODAY}T12:00:00.000Z`);
          date.setUTCDate(date.getUTCDate() + durationDays);
          return date.toISOString();
        })()
      : null;

  updateDemoState((current) => {
    const request = current.accessRequests.find(
      (item) => item.id === requestId,
    );
    if (!request || request.status !== "pending") return current;

    return {
      ...current,
      accessRequests: current.accessRequests.map((item) =>
        item.id === requestId
          ? {
              ...item,
              status: decision === "approve" ? "approved" : "declined",
              respondedAt,
              grantId: expiresAt ? `${request.id}-consent` : null,
            }
          : item,
      ),
      consents: expiresAt
        ? [
            {
              id: `${request.id}-consent`,
              requestId: request.id,
              patientId: request.patientId,
              patientName: request.patientName,
              doctorId: request.doctorId,
              doctor: request.doctor,
              scope: request.scope,
              grantedAt: respondedAt,
              expiresAt,
              status: "active",
              revokedAt: null,
            },
            ...current.consents,
          ]
        : current.consents,
    };
  });
}

function revokeConsent(consentId: string) {
  updateDemoState((current) => ({
    ...current,
    consents: current.consents.map((consent) =>
      consent.id === consentId && consent.status === "active"
        ? {
            ...consent,
            status: "revoked",
            revokedAt: `${DEMO_TODAY}T12:00:00.000Z`,
          }
        : consent,
    ),
  }));
}

function addAppointment(appointment: PatientAppointment) {
  updateDemoState((current) => ({
    ...current,
    appointments: [appointment, ...current.appointments],
  }));
}

function addCheckIn(checkIn: PatientCheckIn) {
  updateDemoState((current) => ({
    ...current,
    checkIns: [checkIn, ...current.checkIns],
  }));
}

function hasActiveDemoConsent(
  state: PatientDemoState,
  patientId: string,
  doctorId: string,
) {
  return state.consents.some(
    (consent) =>
      consent.patientId === patientId &&
      consent.doctorId === doctorId &&
      consent.status === "active" &&
      consent.expiresAt > `${DEMO_TODAY}T12:00:00.000Z`,
  );
}

export function hasActivePrescriptionDemoConsent(
  consents: PatientConsent[],
  patientId: string,
  doctorId: string,
) {
  return consents.some(
    (consent) =>
      consent.patientId === patientId &&
      consent.doctorId === doctorId &&
      consent.status === "active" &&
      consent.expiresAt > `${DEMO_TODAY}T12:00:00.000Z` &&
      consent.scope.includes(PRESCRIPTION_CONSENT_SCOPE),
  );
}

function requestPatientAccess(request: {
  patientId: string;
  patientName: string;
  doctorId: string;
  doctor: string;
  specialty: string;
  scope: string[];
  reason: string;
}) {
  const submittedAt = `${DEMO_TODAY}T12:00:00.000Z`;
  updateDemoState((current) => {
    if (
      hasActiveDemoConsent(current, request.patientId, request.doctorId) ||
      current.accessRequests.some(
        (item) =>
          item.patientId === request.patientId &&
          item.doctorId === request.doctorId &&
          item.status === "pending",
      )
    ) {
      return current;
    }

    return {
      ...current,
      accessRequests: [
        {
          ...request,
          id: `doctor-access-demo-${current.accessRequests.length + 1}`,
          submittedAt,
          status: "pending",
          respondedAt: null,
          grantId: null,
        },
        ...current.accessRequests,
      ],
    };
  });
}

function saveDoctorNote(
  note: Omit<DoctorClinicalNote, "id" | "createdAt" | "updatedAt"> & {
    id?: string;
  },
) {
  if (!hasActiveDemoConsent(snapshot.state, note.patientId, note.doctorId)) {
    return null;
  }

  const id =
    note.id ?? `clinical-note-demo-${snapshot.state.doctorNotes.length + 1}`;
  let saved = false;
  updateDemoState((current) => {
    if (!hasActiveDemoConsent(current, note.patientId, note.doctorId)) {
      return current;
    }
    const existing = current.doctorNotes.find(
      (item) => item.id === id && item.doctorId === note.doctorId,
    );
    const updatedAt = `${DEMO_TODAY}T12:00:00.000Z`;
    const savedNote: DoctorClinicalNote = {
      ...note,
      id,
      createdAt: existing?.createdAt ?? updatedAt,
      updatedAt,
    };
    saved = true;
    return {
      ...current,
      doctorNotes: existing
        ? current.doctorNotes.map((item) =>
            item.id === id ? savedNote : item,
          )
        : [savedNote, ...current.doctorNotes],
    };
  });
  return saved ? id : null;
}

function createDoctorPrescription(
  prescription: Omit<
    DoctorPrescription,
    "id" | "status" | "statusHistory" | "createdAt" | "updatedAt" | "signedAt"
  >,
) {
  if (
    !hasActivePrescriptionDemoConsent(
      snapshot.state.consents,
      prescription.patientId,
      prescription.doctorId,
    ) ||
    !prescription.medicine.trim() ||
    !prescription.dosage.trim() ||
    !prescription.frequency.trim() ||
    !Number.isInteger(prescription.durationDays) ||
    prescription.durationDays < 1 ||
    prescription.durationDays > 365 ||
    !Number.isInteger(prescription.quantity) ||
    prescription.quantity < 1 ||
    prescription.quantity > 1000 ||
    !isValidDateOnlyString(prescription.validUntil)
  ) {
    return null;
  }

  const id = `prescription-demo-${snapshot.state.doctorPrescriptions.length + 1}`;
  const createdAt = `${DEMO_TODAY}T12:00:00.000Z`;
  let created = false;
  updateDemoState((current) => {
    if (
      !hasActivePrescriptionDemoConsent(
        current.consents,
        prescription.patientId,
        prescription.doctorId,
      )
    ) {
      return current;
    }
    const newPrescription: DoctorPrescription = {
      ...prescription,
      id,
      status: "draft",
      statusHistory: [{ status: "draft", updatedAt: createdAt }],
      createdAt,
      updatedAt: createdAt,
      signedAt: null,
    };
    created = true;
    return {
      ...current,
      doctorPrescriptions: [newPrescription, ...current.doctorPrescriptions],
    };
  });
  return created ? id : null;
}

function transitionDoctorPrescription(
  prescriptionId: string,
  status: DoctorPrescriptionStatus,
) {
  updateDemoState((current) => {
    const prescription = current.doctorPrescriptions.find(
      (item) => item.id === prescriptionId,
    );
    if (
      !prescription ||
      !hasActivePrescriptionDemoConsent(
        current.consents,
        prescription.patientId,
        prescription.doctorId,
      )
    ) {
      return current;
    }
    const validTransition =
      (prescription.status === "draft" &&
        (status === "pending-review" || status === "discontinued")) ||
      (prescription.status === "pending-review" &&
        (status === "signed-demo" || status === "discontinued")) ||
      (prescription.status === "signed-demo" &&
        (status === "discontinued" || status === "revoked-demo"));
    if (!validTransition) return current;

    const updatedAt = `${DEMO_TODAY}T12:00:00.000Z`;
    return {
      ...current,
      doctorPrescriptions: current.doctorPrescriptions.map((item) =>
        item.id === prescriptionId
          ? {
              ...item,
              status,
              updatedAt,
              signedAt: status === "signed-demo" ? updatedAt : item.signedAt,
              statusHistory: [
                ...item.statusHistory,
                { status, updatedAt },
              ],
            }
          : item,
      ),
    };
  });
}

function requestTreatmentExtension(
  extension: Omit<
    DoctorTreatmentExtension,
    "id" | "status" | "createdAt"
  >,
) {
  if (
    !extension.reason.trim() ||
    !Number.isInteger(extension.durationDays) ||
    extension.durationDays < 1 ||
    extension.durationDays > 365
  ) {
    return null;
  }

  const id = `extension-demo-${snapshot.state.treatmentExtensions.length + 1}`;
  const createdAt = `${DEMO_TODAY}T12:00:00.000Z`;
  let created = false;
  updateDemoState((current) => {
    const prescription = current.doctorPrescriptions.find(
      (item) =>
        item.id === extension.prescriptionId &&
        item.patientId === extension.patientId &&
        item.doctorId === extension.doctorId &&
        item.status === "signed-demo",
    );
    if (
      !prescription ||
      !hasActivePrescriptionDemoConsent(
        current.consents,
        extension.patientId,
        extension.doctorId,
      )
    ) {
      return current;
    }
    created = true;
    return {
      ...current,
      treatmentExtensions: [
        {
          ...extension,
          id,
          status: "pending-review-demo",
          createdAt,
        },
        ...current.treatmentExtensions,
      ],
    };
  });
  return created ? id : null;
}

function recordPharmacyDispensing(
  prescriptionId: string,
  quantity: number,
) {
  if (!Number.isInteger(quantity) || quantity <= 0) return null;

  let createdId: string | null = null;
  updateDemoState((current) => {
    const prescription = current.doctorPrescriptions.find(
      (item) => item.id === prescriptionId,
    );
    if (
      !prescription ||
      prescription.status !== "signed-demo" ||
      prescription.validUntil < DEMO_TODAY ||
      !hasActivePrescriptionDemoConsent(
        current.consents,
        prescription.patientId,
        prescription.doctorId,
      )
    ) {
      return current;
    }

    const dispensedSoFar = current.pharmacyTransactions
      .filter((transaction) => transaction.prescriptionId === prescriptionId)
      .reduce((total, transaction) => total + transaction.quantity, 0);
    const remaining = prescription.quantity - dispensedSoFar;
    if (quantity > remaining) return current;

    const remainingAfter = remaining - quantity;
    const id = `pharmacy-dispense-demo-${current.pharmacyTransactions.length + 1}`;
    createdId = id;
    return {
      ...current,
      pharmacyTransactions: [
        {
          id,
          prescriptionId,
          patientId: prescription.patientId,
          medicine: prescription.medicine,
          quantity,
          remainingAfter,
          occurredAt: `${DEMO_TODAY}T12:00:00.000Z`,
          kind: remainingAfter === 0 ? "complete-demo" : "partial-demo",
        },
        ...current.pharmacyTransactions,
      ],
    };
  });
  return createdId;
}

export function PatientDemoProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    initializeDemoStore();
  }, []);

  const currentSnapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const value = useMemo(
    () => ({
      ...currentSnapshot,
      respondToAccessRequest,
      revokeConsent,
      addAppointment,
      addCheckIn,
      requestPatientAccess,
      saveDoctorNote,
      createDoctorPrescription,
      transitionDoctorPrescription,
      requestTreatmentExtension,
      recordPharmacyDispensing,
    }),
    [currentSnapshot],
  );

  return (
    <PatientDemoContext.Provider value={value}>
      {children}
    </PatientDemoContext.Provider>
  );
}

export function usePatientDemo() {
  const context = useContext(PatientDemoContext);
  if (!context) {
    throw new Error("usePatientDemo must be used within PatientDemoProvider.");
  }
  return context;
}

export const HealthBridgeDemoProvider = PatientDemoProvider;
export const useHealthBridgeDemo = usePatientDemo;

