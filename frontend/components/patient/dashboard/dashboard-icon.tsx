import type { ReactNode } from "react";

export type DashboardIconName =
  | "overview"
  | "records"
  | "appointments"
  | "prescriptions"
  | "wellness"
  | "profile"
  | "settings"
  | "search"
  | "bell"
  | "menu"
  | "close"
  | "arrow"
  | "chevron"
  | "check"
  | "activity"
  | "clock"
  | "shield"
  | "heart";

const iconPaths: Record<DashboardIconName, ReactNode> = {
  overview: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="4" rx="1.5" />
      <rect x="13.5" y="10.5" width="7" height="10" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  records: (
    <>
      <path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
      <path d="M14 3.75v4h4M8.5 12h5M8.5 15.5h7" />
    </>
  ),
  appointments: (
    <>
      <rect x="4" y="5.5" width="16" height="15" rx="2" />
      <path d="M8 3.5v4M16 3.5v4M4 9.5h16M8 13h2M14 13h2M8 16.5h2" />
    </>
  ),
  prescriptions: (
    <>
      <path d="m8 16 8-8a4.24 4.24 0 0 1 6 6l-8 8a4.24 4.24 0 0 1-6-6Z" />
      <path d="m10.5 13.5 6 6" />
      <path d="M2 5h8M6 1v8" />
    </>
  ),
  wellness: (
    <>
      <path d="M20.2 8.7c0 5.2-8.2 10.3-8.2 10.3S3.8 13.9 3.8 8.7A4.2 4.2 0 0 1 12 6.8a4.2 4.2 0 0 1 8.2 1.9Z" />
      <path d="M7.5 11h2l1.2-2.2 2.1 4.4 1.2-2.2h2.5" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 0 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3h-.2a1.8 1.8 0 0 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 0 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 0 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 0 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3Z" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.5 15.5 4.2 4.2" />
    </>
  ),
  bell: (
    <>
      <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  check: <path d="m5 12 4 4L19 6" />,
  activity: (
    <>
      <path d="M3 12h4l3-8 4 16 3-8h4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  shield: (
    <>
      <path d="M12 21s7-3.5 7-9V5l-7-2.5L5 5v7c0 5.5 7 9 7 9Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  heart: (
    <>
      <path d="M20.2 8.7c0 5.2-8.2 10.3-8.2 10.3S3.8 13.9 3.8 8.7A4.2 4.2 0 0 1 12 6.8a4.2 4.2 0 0 1 8.2 1.9Z" />
    </>
  ),
};

export function DashboardIcon({
  name,
  className,
}: {
  name: DashboardIconName;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
    >
      {iconPaths[name]}
    </svg>
  );
}
