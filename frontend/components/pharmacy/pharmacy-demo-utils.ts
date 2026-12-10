import {
  DEMO_TODAY,
  hasActivePrescriptionDemoConsent,
  type DoctorPrescription,
  type PatientConsent,
  type PharmacyDispensingTransaction,
} from "../patient/patient-demo-context";

export type PharmacyPrescriptionStatus =
  | "available"
  | "consent-required"
  | "not-signed"
  | "expired"
  | "revoked";

export function getPharmacyPrescriptionStatus(
  prescription: DoctorPrescription,
  consents: PatientConsent[],
): PharmacyPrescriptionStatus {
  if (
    !hasActivePrescriptionDemoConsent(
      consents,
      prescription.patientId,
      prescription.doctorId,
    )
  ) {
    return "consent-required";
  }
  if (
    prescription.status === "revoked-demo" ||
    prescription.status === "discontinued"
  ) {
    return "revoked";
  }
  if (prescription.status !== "signed-demo") return "not-signed";
  if (prescription.validUntil < DEMO_TODAY) return "expired";
  return "available";
}

export function getDispensedQuantity(
  prescriptionId: string,
  transactions: PharmacyDispensingTransaction[],
) {
  return transactions
    .filter((transaction) => transaction.prescriptionId === prescriptionId)
    .reduce((total, transaction) => total + transaction.quantity, 0);
}

export function formatPharmacyCode(prescriptionId: string) {
  return `RX-DEMO-${prescriptionId}`;
}

export function formatDemoQuantity(quantity: number) {
  return `${quantity} fictional ${quantity === 1 ? "unit" : "units"}`;
}

export function findPrescriptionByDemoCode(
  code: string,
  prescriptions: DoctorPrescription[],
) {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return undefined;
  return prescriptions.find(
    (prescription) =>
      prescription.id.toUpperCase() === normalized ||
      formatPharmacyCode(prescription.id).toUpperCase() === normalized,
  );
}

export function pharmacyStatusLabel(status: PharmacyPrescriptionStatus) {
  switch (status) {
    case "available":
      return "Signed · available in demo";
    case "consent-required":
      return "Patient demo consent unavailable";
    case "not-signed":
      return "Not signed by Doctor · DEMO";
    case "expired":
      return "Expired · DEMO";
    case "revoked":
      return "Revoked or discontinued · DEMO";
  }
}
