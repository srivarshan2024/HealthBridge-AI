import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  WorkspacePlaceholder,
  type WorkspaceSection,
} from "@/components/dashboard/workspace-placeholder";

const sections: Record<string, WorkspaceSection> = {
  records: {
    title: "Health records",
    description:
      "A place to organize and review your health information in one view.",
    icon: "records",
  },
  appointments: {
    title: "Appointments",
    description:
      "A place to keep upcoming care visits and appointment details together.",
    icon: "appointments",
  },
  prescriptions: {
    title: "Prescriptions",
    description:
      "A place to keep track of prescription details and their current status.",
    icon: "prescriptions",
  },
  wellness: {
    title: "Wellness",
    description:
      "A place for regular check-ins and everyday wellbeing reflections.",
    icon: "wellness",
  },
  profile: {
    title: "Profile",
    description:
      "A place to review your personal dashboard preferences and profile details.",
    icon: "profile",
  },
  settings: {
    title: "Settings",
    description:
      "A place to manage preferences for your HealthBridge-AI experience.",
    icon: "settings",
  },
};

export function generateStaticParams() {
  return Object.keys(sections).map((section) => ({ section }));
}

type PatientSectionPageProps = {
  params: Promise<{ section: string }>;
};

export async function generateMetadata({
  params,
}: PatientSectionPageProps): Promise<Metadata> {
  const { section } = await params;
  const page = sections[section];

  return {
    title: page
      ? `${page.title} | HealthBridge-AI`
      : "Patient workspace | HealthBridge-AI",
  };
}

export default async function PatientSectionPage({
  params,
}: PatientSectionPageProps) {
  const { section } = await params;
  const page = sections[section];

  if (!page) notFound();

  return (
    <WorkspacePlaceholder
      dashboardHref="/patient/dashboard"
      eyebrow="Patient workspace"
      notice="This section is not connected to a provider or health record system. No real patient information is displayed here."
      page={page}
      section={section}
      sections={sections}
      workspace="Patient"
    />
  );
}
