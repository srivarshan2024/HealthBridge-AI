import type { Metadata } from "next";
import { PharmacyDashboard } from "@/components/pharmacy/dashboard/pharmacy-dashboard";

export const metadata: Metadata = {
  title: "Pharmacy Dashboard | HealthBridge-AI",
  description:
    "A pharmacy workspace demo with fictional prescriptions, simulated verification, and mock dispensing quantities.",
};

export default function PharmacyDashboardPage() {
  return <PharmacyDashboard />;
}
