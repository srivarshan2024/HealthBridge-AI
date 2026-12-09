import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  WorkspacePlaceholder,
  type WorkspaceSection,
} from "@/components/dashboard/workspace-placeholder";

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
      "A demo space for browsing the fictional patient profiles shown in the workspace.",
    icon: "profile",
  },
  records: {
    title: "Health records",
    description:
      "A demo space for sample record references. No provider records are connected.",
    icon: "records",
  },
  prescriptions: {
    title: "Prescriptions",
    description:
      "A demo space for fictional prescription workflow examples only.",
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
