import type { DashboardNavigationGroup } from "../dashboard/dashboard-sidebar";

export const doctorNavigationGroups: DashboardNavigationGroup[] = [
  {
    label: "Workspace",
    links: [
      { label: "Overview", href: "/doctor/dashboard", icon: "overview" },
      {
        label: "Appointments",
        href: "/doctor/appointments",
        icon: "appointments",
      },
      { label: "Patients", href: "/doctor/patients", icon: "profile" },
      { label: "Health records", href: "/doctor/records", icon: "records" },
      {
        label: "Prescriptions",
        href: "/doctor/prescriptions",
        icon: "prescriptions",
      },
    ],
  },
  {
    label: "Account",
    links: [
      { label: "Profile", href: "/doctor/profile", icon: "profile" },
      { label: "Settings", href: "/doctor/settings", icon: "settings" },
    ],
  },
];
