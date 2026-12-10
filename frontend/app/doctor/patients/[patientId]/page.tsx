import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoctorPatientsPage } from "@/components/doctor/doctor-patients-page";
import { doctorSamplePatients } from "@/components/doctor/doctor-demo-data";

type DoctorPatientPageProps = {
  params: Promise<{ patientId: string }>;
};

export function generateStaticParams() {
  return doctorSamplePatients.map((patient) => ({
    patientId: patient.id,
  }));
}

export async function generateMetadata({
  params,
}: DoctorPatientPageProps): Promise<Metadata> {
  const { patientId } = await params;
  const patient = doctorSamplePatients.find((item) => item.id === patientId);
  return {
    title: patient
      ? `${patient.name} · Patient demo | Doctor workspace`
      : "Patient demo | Doctor workspace",
  };
}

export default async function DoctorPatientPage({
  params,
}: DoctorPatientPageProps) {
  const { patientId } = await params;
  if (!doctorSamplePatients.some((patient) => patient.id === patientId)) {
    notFound();
  }
  return (
    <DoctorPatientsPage initialPatientId={patientId} key={patientId} />
  );
}
