import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  WorkspacePlaceholder,
  type WorkspaceSection,
} from "@/components/dashboard/workspace-placeholder";
import { DoctorPatientsPage } from "@/components/doctor/doctor-patients-page";
import { DoctorPrescriptionsPage } from "@/components/doctor/doctor-prescriptions-page";
import { DoctorRecordsPage } from "@/components/doctor/doctor-records-page";

const sections: Record<string, WorkspaceSection> = {
  appointments: {
    title: "Appointments",
    description:
      "A demo space for reviewing the sample schedule and fictional appointment details.",
    icon: "appointments",
  },
  patients: {
    title: "Patients",
    description:
      "Review fictional patient profiles, request demo access, and check consent status.",
    icon: "profile",
  },
  records: {
    title: "Health records",
    description:
      "Review patient-approved fictional record previews and edit demo clinical notes.",
    icon: "records",
  },
  prescriptions: {
    title: "Prescriptions",
    description:
      "Create, review, simulate signing, and track fictional prescriptions.",
    icon: "prescriptions",
  },
  profile: {
    title: "Profile",
    description:
      "A demo space for the sample doctor profile and workspace preferences.",
    icon: "profile",
  },
  settings: {
    title: "Settings",
    description:
      "A demo space for doctor workspace settings and display preferences.",
    icon: "settings",
  },
};

export function generateStaticParams() {
  return Object.keys(sections).map((section) => ({ section }));
}

type DoctorSectionPageProps = {
  params: Promise<{ section: string }>;
};

export async function generateMetadata({
  params,
}: DoctorSectionPageProps): Promise<Metadata> {
  const { section } = await params;
  const page = sections[section];

  return {
    title: page
      ? `${page.title} | Doctor Workspace | HealthBridge-AI`
      : "Doctor workspace | HealthBridge-AI",
  };
}

export default async function DoctorSectionPage({
  params,
}: DoctorSectionPageProps) {
  const { section } = await params;
  const page = sections[section];

  if (!page) notFound();

  if (section === "patients") {
    return <DoctorPatientsPage initialPatientId={undefined} />;
  }
  if (section === "records") {
    return <DoctorRecordsPage />;
  }
  if (section === "prescriptions") {
    return <DoctorPrescriptionsPage />;
  }

  return (
    <WorkspacePlaceholder
      dashboardHref="/doctor/dashboard"
      eyebrow="Doctor workspace · Demo"
      notice="This page uses fictional examples only. It is not connected to patients, providers, or clinical systems and does not perform medical operations."
      page={page}
      section={section}
      sections={sections}
      workspace="Doctor"
    />
  );
}
