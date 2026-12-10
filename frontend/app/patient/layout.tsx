import type { ReactNode } from "react";
import { PatientDemoProvider } from "@/components/patient/patient-demo-context";

export default function PatientLayout({ children }: { children: ReactNode }) {
  return <PatientDemoProvider>{children}</PatientDemoProvider>;
}
