import type { ReactNode } from "react";
import { HealthBridgeDemoProvider } from "@/components/patient/patient-demo-context";

export default function PharmacyLayout({ children }: { children: ReactNode }) {
  return <HealthBridgeDemoProvider>{children}</HealthBridgeDemoProvider>;
}
