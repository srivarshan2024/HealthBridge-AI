import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  WorkspacePlaceholder,
  type WorkspaceSection,
} from "@/components/dashboard/workspace-placeholder";
import { PharmacyDispensingPage } from "@/components/pharmacy/pharmacy-dispensing-page";
import { PharmacyPrescriptionsPage } from "@/components/pharmacy/pharmacy-prescriptions-page";
import { PharmacyVerificationPage } from "@/components/pharmacy/pharmacy-verification-page";

const sections: Record<string, WorkspaceSection> = {
  prescriptions: {
    title: "Prescription queue",
    description:
      "Review fictional Doctor demo prescriptions, lifecycle status, demo validity dates, and extension requests.",
    icon: "prescriptions",
  },
  verification: {
    title: "Verification",
    description:
      "Use simulated QR selection or manual demo-code lookup to inspect local prescription status; no real code is scanned or checked.",
    icon: "shield",
  },
  dispensing: {
    title: "Dispensing",
    description:
      "Record fictional partial or complete dispense entries and review the local demo transaction ledger.",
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

  if (section === "prescriptions") return <PharmacyPrescriptionsPage />;
  if (section === "verification") return <PharmacyVerificationPage />;
  if (section === "dispensing") return <PharmacyDispensingPage />;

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
