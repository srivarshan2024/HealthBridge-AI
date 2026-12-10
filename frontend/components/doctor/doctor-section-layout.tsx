"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { DashboardSidebar } from "../dashboard/dashboard-sidebar";
import { DashboardIcon } from "../patient/dashboard/dashboard-icon";
import sharedStyles from "../patient/dashboard/patient-dashboard.module.css";
import { DEMO_DOCTOR_NAME } from "./doctor-demo-data";
import { doctorNavigationGroups } from "./doctor-navigation";
import styles from "./doctor-features.module.css";

export function DoctorSectionLayout({
  activeHref,
  title,
  children,
}: {
  activeHref: string;
  title: string;
  children: ReactNode;
}) {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  return (
    <div className={`${sharedStyles.dashboard} ${styles.doctorDashboard}`}>
      {mobileNavigationOpen ? (
        <button
          aria-label="Close navigation"
          className={sharedStyles.mobileOverlay}
          onClick={() => setMobileNavigationOpen(false)}
          type="button"
        />
      ) : null}
      <DashboardSidebar
        activeHref={activeHref}
        brandHref="/doctor/dashboard"
        groups={doctorNavigationGroups}
        isOpen={mobileNavigationOpen}
        onNavigate={() => setMobileNavigationOpen(false)}
        sidebarId="doctor-sidebar"
        workspace="Doctor"
      />
      <div className={sharedStyles.dashboardMain}>
        <header className={sharedStyles.topbar}>
          <div className={sharedStyles.topbarTitle}>
            <button
              aria-controls="doctor-sidebar"
              aria-expanded={mobileNavigationOpen}
              aria-label={mobileNavigationOpen ? "Close menu" : "Open menu"}
              className={sharedStyles.mobileMenuButton}
              onClick={() => setMobileNavigationOpen((open) => !open)}
              type="button"
            >
              <DashboardIcon name={mobileNavigationOpen ? "close" : "menu"} />
            </button>
            <div>
              <p className={sharedStyles.topbarEyebrow}>Doctor workspace · DEMO</p>
              <h1>{title}</h1>
            </div>
          </div>
          <div className={sharedStyles.topbarActions}>
            <Link
              aria-label="Open doctor profile placeholder"
              className={sharedStyles.profileButton}
              href="/doctor/profile"
            >
              <span
                aria-hidden="true"
                className={`${sharedStyles.profileAvatar} ${styles.doctorAvatar}`}
              >
                MC
              </span>
              <span className={sharedStyles.profileName}>
                {DEMO_DOCTOR_NAME}
              </span>
              <DashboardIcon
                className={sharedStyles.profileChevron}
                name="chevron"
              />
            </Link>
          </div>
        </header>
        <main className={sharedStyles.content}>
          <div className={sharedStyles.demoNotice} role="note">
            <DashboardIcon name="shield" />
            <span>
              <strong>Fictional clinical workflow demo</strong>
              <span>
                No real patient records, authorization, prescribing, or digital
                signing is performed.
              </span>
            </span>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
