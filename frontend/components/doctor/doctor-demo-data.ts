export const DEMO_DOCTOR_ID = "doctor-maya-chen";
export const DEMO_DOCTOR_NAME = "Dr. Maya Chen";
export const DEMO_PATIENT_ID = "DEMO-PT-201";

export type DoctorSamplePatient = {
  id: string;
  name: string;
  lastVisit: string;
  appointment: string;
  appointmentStatus: "Scheduled" | "Completed" | "No visit planned";
  patientPortalLinked: boolean;
};

export const doctorSamplePatients: DoctorSamplePatient[] = [
  {
    id: "DEMO-PT-104",
    name: "Jordan Example",
    lastVisit: "Dec 09, 2026",
    appointment: "9:00 AM today",
    appointmentStatus: "Completed",
    patientPortalLinked: false,
  },
  {
    id: "DEMO-PT-108",
    name: "Riley Sample",
    lastVisit: "Dec 09, 2026",
    appointment: "10:15 AM today",
    appointmentStatus: "Completed",
    patientPortalLinked: false,
  },
  {
    id: "DEMO-PT-112",
    name: "Casey Demo",
    lastVisit: "Nov 25, 2026",
    appointment: "1:30 PM today",
    appointmentStatus: "Scheduled",
    patientPortalLinked: false,
  },
  {
    id: "DEMO-PT-119",
    name: "Morgan Placeholder",
    lastVisit: "Nov 18, 2026",
    appointment: "3:00 PM today",
    appointmentStatus: "Scheduled",
    patientPortalLinked: false,
  },
  {
    id: DEMO_PATIENT_ID,
    name: "Alex Morgan",
    lastVisit: "Dec 02, 2026",
    appointment: "No demo appointment",
    appointmentStatus: "No visit planned",
    patientPortalLinked: true,
  },
];
