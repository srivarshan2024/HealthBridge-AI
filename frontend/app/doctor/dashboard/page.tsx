import type { Metadata } from "next";
import { DoctorDashboard } from "@/components/doctor/dashboard/doctor-dashboard";

export const metadata: Metadata = {
  title: "Doctor Dashboard | HealthBridge-AI",
  description:
    "A fictional doctor workspace overview with sample schedules, patients, and workflow items.",
};

export default function DoctorDashboardPage() {
  return <DoctorDashboard />;
}
