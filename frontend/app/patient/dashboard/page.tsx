import type { Metadata } from "next";
import { PatientDashboard } from "@/components/patient/dashboard/patient-dashboard";

export const metadata: Metadata = {
  title: "Patient Dashboard | HealthBridge-AI",
  description:
    "A sample patient dashboard for reviewing health records, appointments, prescriptions, and wellness.",
};

export default function PatientDashboardPage() {
  return <PatientDashboard />;
}
