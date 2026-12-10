import type { DashboardNavigationGroup } from "../dashboard/dashboard-sidebar";

export const patientNavigationGroups: DashboardNavigationGroup[] = [
  {
    label: "Workspace",
    links: [
      { label: "Overview", href: "/patient/dashboard", icon: "overview" },
      { label: "Health records", href: "/patient/records", icon: "records" },
      {
        label: "Appointments",
        href: "/patient/appointments",
        icon: "appointments",
      },
      {
        label: "Prescriptions",
        href: "/patient/prescriptions",
        icon: "prescriptions",
      },
      { label: "Wellness", href: "/patient/wellness", icon: "wellness" },
    ],
  },
  {
    label: "Privacy",
    links: [
      {
        label: "Access requests",
        href: "/patient/access-requests",
        icon: "profile",
      },
      {
        label: "Consent management",
        href: "/patient/consents",
        icon: "shield",
      },
      {
        label: "Access history",
        href: "/patient/access-history",
        icon: "activity",
      },
    ],
  },
  {
    label: "Account",
    links: [
      { label: "Profile", href: "/patient/profile", icon: "profile" },
      { label: "Settings", href: "/patient/settings", icon: "settings" },
    ],
  },
];
