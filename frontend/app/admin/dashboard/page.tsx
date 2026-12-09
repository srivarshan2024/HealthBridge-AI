import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/dashboard/admin-dashboard";

export const metadata: Metadata = {
  title: "Admin Dashboard | HealthBridge-AI",
  description:
    "A platform administration demo with fictional account metrics, user samples, and local verification workflows.",
};

export default function AdminDashboardPage() {
  return <AdminDashboard />;
}
