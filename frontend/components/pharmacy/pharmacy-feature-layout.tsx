"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  DashboardSidebar,
} from "../dashboard/dashboard-sidebar";
import {
  DashboardIcon,
} from "../patient/dashboard/dashboard-icon";
import sharedStyles from "../patient/dashboard/patient-dashboard.module.css";
import { pharmacyNavigationGroups } from "./pharmacy-navigation";
import styles from "./pharmacy-features.module.css";

export function PharmacyFeatureLayout({
  activeHref,
  title,
  eyebrow,
  children,
}: {
  activeHref: string;
  title: string;
  eyebrow: string;
  children: ReactNode;
}) {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  return (
    <div className={`${sharedStyles.dashboard} ${styles.pharmacyDashboard}`}>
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
        brandHref="/pharmacy/dashboard"
        groups={pharmacyNavigationGroups}
        isOpen={mobileNavigationOpen}
        onNavigate={() => setMobileNavigationOpen(false)}
        sidebarId="pharmacy-sidebar"
        workspace="Pharmacy"
      />
      <div className={sharedStyles.dashboardMain}>
        <header className={sharedStyles.topbar}>
          <div className={sharedStyles.topbarTitle}>
            <button
              aria-controls="pharmacy-sidebar"
              aria-expanded={mobileNavigationOpen}
              aria-label={mobileNavigationOpen ? "Close menu" : "Open menu"}
              className={sharedStyles.mobileMenuButton}
              onClick={() => setMobileNavigationOpen((open) => !open)}
              type="button"
            >
              <DashboardIcon name={mobileNavigationOpen ? "close" : "menu"} />
            </button>
            <div>
              <p className={sharedStyles.topbarEyebrow}>Pharmacy workspace · DEMO</p>
              <h1>{title}</h1>
            </div>
          </div>
          <Link
            aria-label="Open sample pharmacy profile"
            className={sharedStyles.profileButton}
            href="/pharmacy/profile"
          >
            <span
              aria-hidden="true"
              className={`${sharedStyles.profileAvatar} ${styles.pharmacyAvatar}`}
            >
              SP
            </span>
            <span className={sharedStyles.profileName}>Sample Pharmacy</span>
            <DashboardIcon
              className={sharedStyles.profileChevron}
              name="chevron"
            />
          </Link>
        </header>

        <main className={sharedStyles.content}>
          <div className={sharedStyles.demoNotice} role="note">
            <DashboardIcon name="shield" />
            <span>
              <strong>Fictional pharmacy workflow</strong>
              <span>
                This is a local DEMO only. No camera, verification service,
                inventory, payment, or real dispensing is connected.
              </span>
            </span>
          </div>
          <div className={styles.featurePage}>
            <header className={styles.pageIntro}>
              <div>
                <p className={styles.eyebrow}>{eyebrow}</p>
                <h2>{title}</h2>
                <p>
                  Fictional Doctor-issued sample prescriptions only. A
                  simulated status is not a valid prescription or authorization.
                </p>
              </div>
              <span className={styles.demoBadge}>DEMO · NO REAL DISPENSING</span>
            </header>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
