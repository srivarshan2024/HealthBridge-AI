import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  WorkspacePlaceholder,
  type WorkspaceSection,
} from "@/components/dashboard/workspace-placeholder";

const sections: Record<string, WorkspaceSection> = {
  prescriptions: {
    title: "Prescription queue",
    description:
      "A demo space for reviewing the fictional prescription records shown in the pharmacy workspace.",
    icon: "prescriptions",
  },
  verification: {
    title: "Verification",
    description:
      "A demo space for simulated verification outcomes. No real code is scanned or checked.",
    icon: "shield",
  },
  dispensing: {
    title: "Dispensing",
    description:
      "A demo space for fictional dispensing entries and mock quantity updates.",
    icon: "activity",
  },
  profile: {
    title: "Pharmacy profile",
    description:
      "A demo space for the sample pharmacy workspace profile.",
    icon: "profile",
  },
  settings: {
    title: "Settings",
    description:
      "A demo space for pharmacy workspace preferences.",
    icon: "settings",
  },
};

export function generateStaticParams() {
  return Object.keys(sections).map((section) => ({ section }));
}

type PharmacySectionPageProps = {
  params: Promise<{ section: string }>;
};

export async function generateMetadata({
  params,
}: PharmacySectionPageProps): Promise<Metadata> {
  const { section } = await params;
  const page = sections[section];

  return {
    title: page
      ? `${page.title} | Pharmacy Workspace | HealthBridge-AI`
      : "Pharmacy workspace | HealthBridge-AI",
  };
}

export default async function PharmacySectionPage({
  params,
}: PharmacySectionPageProps) {
  const { section } = await params;
  const page = sections[section];

  if (!page) notFound();

  return (
    <WorkspacePlaceholder
      dashboardHref="/pharmacy/dashboard"
      eyebrow="Pharmacy workspace · Demo"
      notice="This page uses fictional examples only. It is not connected to prescriptions, patients, pharmacies, or clinical systems and does not perform pharmacy operations."
      page={page}
      section={section}
      sections={sections}
      workspace="Pharmacy"
    />
  );
}
