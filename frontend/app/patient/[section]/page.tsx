import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  WorkspacePlaceholder,
  type WorkspaceSection,
} from "@/components/dashboard/workspace-placeholder";
import {
  PatientAccessHistoryPage,
  PatientAccessRequestsPage,
  PatientConsentsPage,
} from "@/components/patient/patient-access-pages";
import { PatientAppointmentsPage } from "@/components/patient/patient-appointments-page";
import { PatientPrescriptionsPage } from "@/components/patient/patient-prescriptions-page";
import { PatientProfilePage } from "@/components/patient/patient-profile-page";
import { PatientRecordsPage } from "@/components/patient/patient-records-page";
import { PatientWellnessPage } from "@/components/patient/patient-wellness-page";

const sections: Record<string, WorkspaceSection> = {
  records: {
    title: "Health records",
    description: "Browse fictional medical history and report previews.",
    icon: "records",
  },
  appointments: {
    title: "Appointments",
    description: "Book and review fictional appointments in this browser demo.",
    icon: "appointments",
  },
  prescriptions: {
    title: "Prescriptions",
    description: "Review fictional prescription details and a demo QR-style graphic.",
    icon: "prescriptions",
  },
  wellness: {
    title: "Wellness",
    description: "Review demo check-in history and try a scripted chat.",
    icon: "wellness",
  },
  "access-requests": {
    title: "Doctor access requests",
    description: "Review fictional provider requests and choose a demo response.",
    icon: "profile",
  },
  consents: {
    title: "Consent management",
    description: "Manage fictional consent durations and revoke demo grants.",
    icon: "shield",
  },
  "access-history": {
    title: "Medical record access history",
    description: "Review seeded sample record-access events and current demo grant status.",
    icon: "activity",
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

  switch (section) {
    case "records":
      return <PatientRecordsPage />;
    case "appointments":
      return <PatientAppointmentsPage />;
    case "prescriptions":
      return <PatientPrescriptionsPage />;
    case "wellness":
      return <PatientWellnessPage />;
    case "access-requests":
      return <PatientAccessRequestsPage />;
    case "consents":
      return <PatientConsentsPage />;
    case "access-history":
      return <PatientAccessHistoryPage />;
    case "profile":
      return <PatientProfilePage />;
    default:
      break;
  }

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
