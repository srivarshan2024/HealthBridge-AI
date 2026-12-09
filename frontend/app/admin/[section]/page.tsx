import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  WorkspacePlaceholder,
  type WorkspaceSection,
} from "@/components/dashboard/workspace-placeholder";

const sections: Record<string, WorkspaceSection> = {
  users: {
    title: "Users",
    description:
      "A demo section for the fictional sample accounts shown in platform overview.",
    icon: "profile",
  },
  doctors: {
    title: "Doctors",
    description:
      "A demo section for fictional doctor workspace profiles and sample totals.",
    icon: "wellness",
  },
  pharmacies: {
    title: "Pharmacies",
    description:
      "A demo section for fictional pharmacy workspace profiles and sample totals.",
    icon: "records",
  },
  verification: {
    title: "Verification",
    description:
      "A demo section for simulated review statuses. No credentials or organizations are checked.",
    icon: "shield",
  },
  "activity-logs": {
    title: "Activity logs",
    description:
      "A demo section for fictional platform events. No real user activity is recorded.",
    icon: "activity",
  },
  settings: {
    title: "Settings",
    description:
      "A demo section for platform administration preferences.",
    icon: "settings",
  },
};

export function generateStaticParams() {
  return Object.keys(sections).map((section) => ({ section }));
}

type AdminSectionPageProps = {
  params: Promise<{ section: string }>;
};

export async function generateMetadata({
  params,
}: AdminSectionPageProps): Promise<Metadata> {
  const { section } = await params;
  const page = sections[section];

  return {
    title: page
      ? `${page.title} | Admin Workspace | HealthBridge-AI`
      : "Admin workspace | HealthBridge-AI",
  };
}

export default async function AdminSectionPage({
  params,
}: AdminSectionPageProps) {
  const { section } = await params;
  const page = sections[section];

  if (!page) notFound();

  return (
    <WorkspacePlaceholder
      dashboardHref="/admin/dashboard"
      eyebrow="Admin workspace · Demo"
      notice="This page uses fictional examples only. It is not connected to real users, organizations, or platform systems and performs no administrative operations."
      page={page}
      section={section}
      sections={sections}
      workspace="Admin"
    />
  );
}
