import type { DashboardNavigationGroup } from "../dashboard/dashboard-sidebar";

export const pharmacyNavigationGroups: DashboardNavigationGroup[] = [
  {
    label: "Workspace",
    links: [
      { label: "Overview", href: "/pharmacy/dashboard", icon: "overview" },
      {
        label: "Prescription queue",
        href: "/pharmacy/prescriptions",
        icon: "prescriptions",
      },
      {
        label: "Verification",
        href: "/pharmacy/verification",
        icon: "shield",
      },
      {
        label: "Dispensing",
        href: "/pharmacy/dispensing",
        icon: "activity",
      },
    ],
  },
  {
    label: "Account",
    links: [
      {
        label: "Pharmacy profile",
        href: "/pharmacy/profile",
        icon: "profile",
      },
      { label: "Settings", href: "/pharmacy/settings", icon: "settings" },
    ],
  },
];
