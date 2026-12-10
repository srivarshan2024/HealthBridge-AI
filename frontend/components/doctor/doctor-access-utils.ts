import type {
  PatientAccessRequest,
  PatientConsent,
} from "../patient/patient-demo-context";
import { DEMO_TODAY } from "../patient/patient-demo-context";

export type DoctorPatientAccess =
  | { status: "active"; consent: PatientConsent; request: null }
  | { status: "pending"; consent: null; request: PatientAccessRequest }
  | {
      status: "expired" | "revoked" | "declined" | "not-requested";
      consent: PatientConsent | null;
      request: PatientAccessRequest | null;
    };

export function getDoctorPatientAccess(
  consents: PatientConsent[],
  requests: PatientAccessRequest[],
  patientId: string,
  doctorId: string,
): DoctorPatientAccess {
  const patientConsents = consents
    .filter(
      (consent) =>
        consent.patientId === patientId && consent.doctorId === doctorId,
    )
    .sort((left, right) => right.grantedAt.localeCompare(left.grantedAt));
  const activeConsent = patientConsents.find(
    (consent) =>
      consent.status === "active" &&
      consent.expiresAt > `${DEMO_TODAY}T12:00:00.000Z`,
  );
  if (activeConsent) {
    return { status: "active", consent: activeConsent, request: null };
  }

  const patientRequests = requests
    .filter(
      (request) =>
        request.patientId === patientId && request.doctorId === doctorId,
    )
    .sort((left, right) =>
      right.submittedAt.localeCompare(left.submittedAt),
    );
  const pendingRequest = patientRequests.find(
    (request) => request.status === "pending",
  );
  if (pendingRequest) {
    return { status: "pending", consent: null, request: pendingRequest };
  }

  const latestConsent = patientConsents[0] ?? null;
  if (latestConsent?.status === "revoked") {
    return { status: "revoked", consent: latestConsent, request: null };
  }
  if (
    latestConsent &&
    latestConsent.expiresAt <= `${DEMO_TODAY}T12:00:00.000Z`
  ) {
    return { status: "expired", consent: latestConsent, request: null };
  }

  const latestRequest = patientRequests[0] ?? null;
  if (latestRequest?.status === "declined") {
    return { status: "declined", consent: null, request: latestRequest };
  }
  return { status: "not-requested", consent: null, request: latestRequest };
}

export function doctorAccessLabel(access: DoctorPatientAccess) {
  switch (access.status) {
    case "active":
      return "Approved · active demo consent";
    case "pending":
      return "Pending patient decision";
    case "expired":
      return "Expired demo consent";
    case "revoked":
      return "Revoked demo consent";
    case "declined":
      return "Request declined in demo";
    case "not-requested":
      return "No active demo consent";
  }
}
