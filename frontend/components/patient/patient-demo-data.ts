export type PatientHealthRecord = {
  id: string;
  type: string;
  date: string;
  provider: string;
  category: string;
  summary: string;
  report: string[];
};

export const patientHealthRecords: PatientHealthRecord[] = [
  {
    id: "record-1",
    type: "Wellness visit summary",
    date: "Dec 02, 2026",
    provider: "Dr. Maya Chen",
    category: "Visit",
    summary:
      "A fictional summary of a routine visit. It contains no real clinical findings.",
    report: [
      "Sample report preview only.",
      "This fictional record is not a medical document and should not be used for care decisions.",
      "No real patient information or clinical measurements are included.",
    ],
  },
  {
    id: "record-2",
    type: "Routine blood panel",
    date: "Nov 24, 2026",
    provider: "Sample Diagnostics",
    category: "Lab",
    summary:
      "A fictional laboratory record placeholder. No test results are represented.",
    report: [
      "Sample report preview only.",
      "No laboratory values or interpretation are provided in this demo.",
      "This placeholder is not a real test result.",
    ],
  },
  {
    id: "record-3",
    type: "Immunization record",
    date: "Oct 18, 2026",
    provider: "Care provider (sample)",
    category: "Health",
    summary:
      "A fictional record entry for demonstrating the record viewer.",
    report: [
      "Sample report preview only.",
      "No real immunization or treatment information is included.",
      "This placeholder is not proof of vaccination or a clinical record.",
    ],
  },
];

export type PatientPrescription = {
  id: string;
  reference: string;
  name: string;
  date: string;
  status: "Active" | "Review due";
  prescriber: string;
  details: string;
};

export const patientPrescriptions: PatientPrescription[] = [
  {
    id: "prescription-1",
    reference: "DEMO-RX-001",
    name: "Medication sample A",
    date: "Dec 02, 2026",
    status: "Active",
    prescriber: "Dr. Maya Chen (sample)",
    details:
      "Fictional medication placeholder. This demo does not specify a drug, dose, or treatment instructions.",
  },
  {
    id: "prescription-2",
    reference: "DEMO-RX-002",
    name: "Medication sample B",
    date: "Nov 12, 2026",
    status: "Review due",
    prescriber: "Sample care team",
    details:
      "Fictional medication placeholder. This demo does not specify a drug, dose, or treatment instructions.",
  },
];

export type SampleDoctor = {
  id: string;
  name: string;
  specialty: string;
  location: string;
  unavailableSlots: string[];
};

export const sampleDoctors: SampleDoctor[] = [
  {
    id: "doctor-maya-chen",
    name: "Dr. Maya Chen",
    specialty: "Primary care · Sample provider",
    location: "In-person · Demo appointment",
    unavailableSlots: ["3:00 PM"],
  },
  {
    id: "doctor-samira-nair",
    name: "Dr. Samira Nair",
    specialty: "Wellbeing · Sample provider",
    location: "Video visit · Demo appointment",
    unavailableSlots: ["9:00 AM"],
  },
  {
    id: "doctor-ethan-brooks",
    name: "Dr. Ethan Brooks",
    specialty: "Family medicine · Sample provider",
    location: "In-person · Demo appointment",
    unavailableSlots: ["1:30 PM"],
  },
];

export const appointmentTimeSlots = [
  "9:00 AM",
  "10:30 AM",
  "1:30 PM",
  "3:00 PM",
];
