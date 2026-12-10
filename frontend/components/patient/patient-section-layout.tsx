"use client";

import { useState, type ReactNode } from "react";
import {
  DashboardSidebar,
} from "../dashboard/dashboard-sidebar";
import { DashboardIcon } from "./dashboard/dashboard-icon";
import { usePatientDemo } from "./patient-demo-context";
import { patientNavigationGroups } from "./patient-navigation";
import dashboardStyles from "./dashboard/patient-dashboard.module.css";
import styles from "./patient-features.module.css";

export function PatientSectionLayout({
  activeHref,
  title,
  children,
}: {
  activeHref: string;
  title: string;
  children: ReactNode;
}) {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const { storageNotice } = usePatientDemo();

  return (
    <div className={`${dashboardStyles.dashboard} ${styles.sectionShell}`}>
      {mobileNavigationOpen ? (
        <button
          aria-label="Close navigation"
          className={dashboardStyles.mobileOverlay}
          onClick={() => setMobileNavigationOpen(false)}
          type="button"
        />
      ) : null}
      <DashboardSidebar
        activeHref={activeHref}
        brandHref="/patient/dashboard"
        groups={patientNavigationGroups}
        isOpen={mobileNavigationOpen}
        onNavigate={() => setMobileNavigationOpen(false)}
        sidebarId="patient-sidebar"
        workspace="Patient"
      />
      <div className={dashboardStyles.dashboardMain}>
        <header className={dashboardStyles.topbar}>
          <div className={dashboardStyles.topbarTitle}>
            <button
              aria-controls="patient-sidebar"
              aria-expanded={mobileNavigationOpen}
              aria-label={mobileNavigationOpen ? "Close menu" : "Open menu"}
              className={dashboardStyles.mobileMenuButton}
              onClick={() => setMobileNavigationOpen((open) => !open)}
              type="button"
            >
              <DashboardIcon name={mobileNavigationOpen ? "close" : "menu"} />
            </button>
            <div>
              <p className={dashboardStyles.topbarEyebrow}>Patient workspace</p>
              <h1>{title}</h1>
            </div>
          </div>
          <span className={styles.headerDemoLabel}>DEMO workspace</span>
        </header>
        <main className={dashboardStyles.content}>
          <div className={styles.featureContent}>
            <div className={styles.demoNotice} role="note">
              <DashboardIcon name="shield" />
              <span>
                <strong>Fictional demo content</strong>
                <span>
                  No real medical records, authorization, AI, or provider
                  connection is used.
                </span>
              </span>
            </div>
            {storageNotice ? (
              <p className={styles.storageNotice} role="status">
                {storageNotice}
              </p>
            ) : null}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
