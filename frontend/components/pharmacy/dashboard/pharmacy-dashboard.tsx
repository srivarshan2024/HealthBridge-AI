"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  DashboardSidebar,
  type DashboardNavigationGroup,
} from "../../dashboard/dashboard-sidebar";
import {
  DashboardIcon,
  type DashboardIconName,
} from "../../patient/dashboard/dashboard-icon";
import sharedStyles from "../../patient/dashboard/patient-dashboard.module.css";
import styles from "./pharmacy-dashboard.module.css";

type PrescriptionStatus = "Pending" | "Verified" | "Completed";
type PrescriptionFilter = "All" | PrescriptionStatus;
type VerificationOutcome = "Verified" | "Unverified";

type SamplePrescription = {
  reference: string;
  patient: string;
  medication: string;
  prescribedQuantity: number;
  remainingQuantity: number;
  status: PrescriptionStatus;
  issueDate: string;
};

type SampleDispensing = {
  reference: string;
  medication: string;
  prescribedQuantity: number;
  dispensedQuantity: number;
  status: "In progress" | "Completed";
};

type PharmacyActivity = {
  id: string;
  title: string;
  detail: string;
  time: string;
  icon: DashboardIconName;
};

const navigationGroups: DashboardNavigationGroup[] = [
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

const initialPrescriptions: SamplePrescription[] = [
  {
    reference: "DEMO-RX-201",
    patient: "Avery Example",
    medication: "Medication placeholder A",
    prescribedQuantity: 30,
    remainingQuantity: 30,
    status: "Pending",
    issueDate: "Dec 08, 2026",
  },
  {
    reference: "DEMO-RX-202",
    patient: "Taylor Sample",
    medication: "Medication placeholder B",
    prescribedQuantity: 20,
    remainingQuantity: 12,
    status: "Verified",
    issueDate: "Dec 07, 2026",
  },
  {
    reference: "DEMO-RX-203",
    patient: "Rowan Demo",
    medication: "Medication placeholder C",
    prescribedQuantity: 10,
    remainingQuantity: 0,
    status: "Completed",
    issueDate: "Dec 06, 2026",
  },
  {
    reference: "DEMO-RX-204",
    patient: "Cameron Placeholder",
    medication: "Medication placeholder D",
    prescribedQuantity: 14,
    remainingQuantity: 8,
    status: "Verified",
    issueDate: "Dec 05, 2026",
  },
];

const initialDispensing: SampleDispensing[] = [
  {
    reference: "DEMO-RX-202",
    medication: "Medication placeholder B",
    prescribedQuantity: 20,
    dispensedQuantity: 8,
    status: "In progress",
  },
  {
    reference: "DEMO-RX-203",
    medication: "Medication placeholder C",
    prescribedQuantity: 10,
    dispensedQuantity: 10,
    status: "Completed",
  },
  {
    reference: "DEMO-RX-204",
    medication: "Medication placeholder D",
    prescribedQuantity: 14,
    dispensedQuantity: 6,
    status: "In progress",
  },
];

const initialActivity: PharmacyActivity[] = [
  {
    id: "pharmacy-activity-1",
    title: "Prescription reviewed",
    detail: "DEMO-RX-202 · Sample event",
    time: "Today · 10:14 AM",
    icon: "prescriptions",
  },
  {
    id: "pharmacy-activity-2",
    title: "Demo verification completed",
    detail: "DEMO-RX-201 · Simulated result",
    time: "Today · 9:52 AM",
    icon: "shield",
  },
  {
    id: "pharmacy-activity-3",
    title: "Sample dispensing marked complete",
    detail: "DEMO-RX-203 · Mock quantities",
    time: "Today · 9:30 AM",
    icon: "check",
  },
];

const filters: PrescriptionFilter[] = [
  "All",
  "Pending",
  "Verified",
  "Completed",
];

function MetricCard({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  icon: DashboardIconName;
  tone: "teal" | "blue" | "green" | "sand";
}) {
  return (
    <article className={sharedStyles.statCard}>
      <div className={sharedStyles.statTopline}>
        <span className={sharedStyles.statLabel}>{label}</span>
        <span className={`${sharedStyles.statIcon} ${sharedStyles[tone]}`}>
          <DashboardIcon name={icon} />
        </span>
      </div>
      <p className={sharedStyles.statValue}>{value}</p>
      <p className={sharedStyles.statDetail}>{detail}</p>
    </article>
  );
}

function PanelHeading({
  eyebrow,
  title,
  id,
  action,
}: {
  eyebrow?: string;
  title: string;
  id?: string;
  action?: ReactNode;
}) {
  return (
    <div className={sharedStyles.cardHeading}>
      <div>
        {eyebrow ? (
          <p className={sharedStyles.cardEyebrow}>{eyebrow}</p>
        ) : null}
        <h2 id={id}>{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function PharmacyDashboard() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [prescriptionSearch, setPrescriptionSearch] = useState("");
  const [filter, setFilter] = useState<PrescriptionFilter>("All");
  const [prescriptions, setPrescriptions] =
    useState<SamplePrescription[]>(initialPrescriptions);
  const [dispensing, setDispensing] =
    useState<SampleDispensing[]>(initialDispensing);
  const [selectedReference, setSelectedReference] = useState(
    initialPrescriptions[0].reference,
  );
  const [selectedOutcome, setSelectedOutcome] =
    useState<VerificationOutcome>("Verified");
  const [verificationResult, setVerificationResult] = useState<{
    reference: string;
    outcome: VerificationOutcome;
  } | null>(null);
  const [activity, setActivity] = useState(initialActivity);

  const matchingPrescriptions = useMemo(() => {
    const query = prescriptionSearch.trim().toLowerCase();

    return prescriptions.filter((prescription) => {
      const matchesFilter = filter === "All" || prescription.status === filter;
      const matchesSearch =
        !query ||
        [
          prescription.reference,
          prescription.patient,
          prescription.medication,
          prescription.issueDate,
          prescription.status,
        ].some((value) => value.toLowerCase().includes(query));

      return matchesFilter && matchesSearch;
    });
  }, [filter, prescriptionSearch, prescriptions]);

  const pendingCount = prescriptions.filter(
    (prescription) => prescription.status === "Pending",
  ).length;
  const verifiedCount = prescriptions.filter(
    (prescription) => prescription.status === "Verified",
  ).length;
  const inProgressCount = dispensing.filter(
    (entry) => entry.status === "In progress",
  ).length;
  const completedCount = dispensing.filter(
    (entry) => entry.status === "Completed",
  ).length;
  const verifiablePrescriptions = prescriptions.filter(
    (prescription) => prescription.status !== "Completed",
  );

  function runDemoVerification() {
    const target = prescriptions.find(
      (prescription) => prescription.reference === selectedReference,
    );
    if (!target) return;

    if (selectedOutcome === "Verified") {
      setPrescriptions((current) =>
        current.map((prescription) =>
          prescription.reference === selectedReference
            ? { ...prescription, status: "Verified" }
            : prescription,
        ),
      );
    }

    setVerificationResult({
      reference: selectedReference,
      outcome: selectedOutcome,
    });
    setActivity((current) => [
      {
        id: `verification-${Date.now()}`,
        title: "Demo verification completed",
        detail: `${selectedReference} · ${selectedOutcome.toLowerCase()} (simulated)`,
        time: "Just now · Demo",
        icon: "shield",
      },
      ...current.slice(0, 2),
    ]);
  }

  function advanceDemoDispensing(reference: string) {
    const entry = dispensing.find((item) => item.reference === reference);
    if (!entry || entry.status === "Completed") return;

    const nextQuantity = Math.min(
      entry.dispensedQuantity + 4,
      entry.prescribedQuantity,
    );
    const completed = nextQuantity === entry.prescribedQuantity;

    setDispensing((current) =>
      current.map((item) =>
        item.reference === reference
          ? {
              ...item,
              dispensedQuantity: nextQuantity,
              status: completed ? "Completed" : "In progress",
            }
          : item,
      ),
    );

    setPrescriptions((current) =>
      current.map((prescription) =>
        prescription.reference === reference
          ? {
              ...prescription,
              remainingQuantity:
                prescription.prescribedQuantity - nextQuantity,
              status: completed ? "Completed" : prescription.status,
            }
          : prescription,
      ),
    );
    setActivity((current) => [
      {
        id: `dispensing-${Date.now()}`,
        title: completed
          ? "Sample dispensing marked complete"
          : "Sample dispensing quantity updated",
        detail: `${reference} · Mock quantities only`,
        time: "Just now · Demo",
        icon: completed ? "check" : "activity",
      },
      ...current.slice(0, 2),
    ]);
  }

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
        activeHref="/pharmacy/dashboard"
        brandHref="/pharmacy/dashboard"
        groups={navigationGroups}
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
              <p className={sharedStyles.topbarEyebrow}>Pharmacy workspace</p>
              <h1>Overview</h1>
            </div>
          </div>

          <div className={sharedStyles.topbarActions}>
            <label className={sharedStyles.searchBox}>
              <DashboardIcon name="search" />
              <input
                aria-label="Search fictional prescriptions"
                onChange={(event) => setPrescriptionSearch(event.target.value)}
                placeholder="Search prescriptions"
                type="search"
                value={prescriptionSearch}
              />
            </label>
            <div className={sharedStyles.notificationWrap}>
              <button
                aria-expanded={notificationsOpen}
                aria-label={
                  notificationsOpen
                    ? "Close notifications"
                    : "Open notifications"
                }
                className={sharedStyles.iconButton}
                onClick={() => setNotificationsOpen((open) => !open)}
                type="button"
              >
                <DashboardIcon name={notificationsOpen ? "close" : "bell"} />
                <span
                  aria-hidden="true"
                  className={sharedStyles.notificationDot}
                />
              </button>
              {notificationsOpen ? (
                <div className={sharedStyles.notificationPopover} role="status">
                  <strong>Sample pharmacy update</strong>
                  <span>
                    Two fictional prescriptions are awaiting demo review.
                  </span>
                  <Link
                    href="/pharmacy/prescriptions"
                    onClick={() => setNotificationsOpen(false)}
                  >
                    View sample queue
                  </Link>
                </div>
              ) : null}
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
          </div>
        </header>

        <main className={sharedStyles.content}>
          <div className={sharedStyles.demoNotice} role="note">
            <DashboardIcon name="shield" />
            <span>
              <strong>Pharmacy dashboard demo</strong>
              <span>
                Fictional prescriptions, patients, and quantities only. No
                scanning, verification, or dispensing is performed.
              </span>
            </span>
          </div>

          <section aria-labelledby="pharmacy-welcome" className={styles.welcome}>
            <div>
              <p className={styles.dateLabel}>Wednesday, December 9, 2026</p>
              <h2 id="pharmacy-welcome">
                Welcome to your <span>pharmacy workspace.</span>
              </h2>
              <p>
                Review the sample queue and explore simulated pharmacy
                workflows.
              </p>
            </div>
            <span className={styles.demoBadge}>
              <span />
              Demo workspace
            </span>
          </section>

          <section
            aria-label="Pharmacy dashboard metrics"
            className={styles.metricGrid}
          >
            <MetricCard
              detail="Fictional queue items"
              icon="prescriptions"
              label="Awaiting review"
              tone="teal"
              value={pendingCount}
            />
            <MetricCard
              detail="Demo status only"
              icon="shield"
              label="Verified prescriptions"
              tone="blue"
              value={verifiedCount}
            />
            <MetricCard
              detail="Mock quantities only"
              icon="activity"
              label="Dispensing in progress"
              tone="green"
              value={inProgressCount}
            />
            <MetricCard
              detail="Sample dispensations"
              icon="check"
              label="Completed"
              tone="sand"
              value={completedCount}
            />
          </section>

          <section
            aria-labelledby="queue-heading"
            className={`${sharedStyles.panel} ${styles.pharmacyPanel} ${styles.queuePanel}`}
          >
            <PanelHeading
              action={
                <Link
                  className={sharedStyles.subtleLink}
                  href="/pharmacy/prescriptions"
                >
                  Full queue
                  <DashboardIcon name="chevron" />
                </Link>
              }
              eyebrow="Fictional prescription records"
              id="queue-heading"
              title="Prescription queue"
            />

            <div
              aria-label="Filter prescriptions by status"
              className={styles.filterGroup}
              role="group"
            >
              {filters.map((statusFilter) => (
                <button
                  aria-pressed={filter === statusFilter}
                  className={`${styles.filterButton} ${filter === statusFilter ? styles.filterActive : ""}`}
                  key={statusFilter}
                  onClick={() => setFilter(statusFilter)}
                  type="button"
                >
                  {statusFilter}
                  <span>
                    {statusFilter === "All"
                      ? prescriptions.length
                      : prescriptions.filter(
                          (prescription) =>
                            prescription.status === statusFilter,
                        ).length}
                  </span>
                </button>
              ))}
            </div>

            <div className={styles.queueTable}>
              <div className={styles.queueHeader} aria-hidden="true">
                <span>Prescription reference</span>
                <span>Fictional patient</span>
                <span>Medication</span>
                <span>Prescribed</span>
                <span>Remaining</span>
                <span>Status</span>
                <span>Issue date</span>
              </div>
              {matchingPrescriptions.length ? (
                matchingPrescriptions.map((prescription) => (
                  <article
                    className={styles.queueRow}
                    key={prescription.reference}
                  >
                    <span className={styles.queueReference}>
                      <small>Reference</small>
                      <strong>{prescription.reference}</strong>
                    </span>
                    <span className={styles.queuePatient}>
                      <small>Fictional patient</small>
                      <strong>{prescription.patient}</strong>
                    </span>
                    <span className={styles.queueMedication}>
                      <small>Medication</small>
                      {prescription.medication}
                    </span>
                    <span className={styles.queueQuantity}>
                      <small>Prescribed</small>
                      {prescription.prescribedQuantity} units
                    </span>
                    <span className={styles.queueQuantity}>
                      <small>Remaining</small>
                      {prescription.remainingQuantity} units
                    </span>
                    <span className={styles.queueStatus}>
                      <small>Status</small>
                      <span
                        className={`${styles.statusPill} ${styles[prescription.status.toLowerCase()]}`}
                      >
                        {prescription.status}
                      </span>
                    </span>
                    <span className={styles.queueDate}>
                      <small>Issue date</small>
                      {prescription.issueDate}
                    </span>
                  </article>
                ))
              ) : (
                <div className={styles.emptyState} role="status">
                  <span>
                    No fictional prescriptions match the search and status
                    filter.
                  </span>
                  <button
                    onClick={() => {
                      setPrescriptionSearch("");
                      setFilter("All");
                    }}
                    type="button"
                  >
                    Clear search and filters
                  </button>
                </div>
              )}
            </div>
            <p className={styles.sectionFootnote}>
              All references, patients, medications, and quantities are
              fictional.
            </p>
          </section>

          <div className={styles.contentGrid}>
            <section
              aria-labelledby="verification-heading"
              className={`${sharedStyles.panel} ${styles.pharmacyPanel}`}
            >
              <PanelHeading
                eyebrow="Simulated only"
                id="verification-heading"
                title="QR verification demo"
              />
              <div className={styles.verificationNotice} role="note">
                <DashboardIcon name="shield" />
                <span>
                  No camera is used and no real code is scanned. Choose a
                  fictional example to see a mock result.
                </span>
              </div>
              <label className={styles.fieldLabel} htmlFor="demo-reference">
                Sample prescription
              </label>
              <select
                className={styles.selectField}
                id="demo-reference"
                onChange={(event) => {
                  setSelectedReference(event.target.value);
                  setVerificationResult(null);
                }}
                value={selectedReference}
              >
                {verifiablePrescriptions.map((prescription) => (
                  <option
                    key={prescription.reference}
                    value={prescription.reference}
                  >
                    {prescription.reference} · {prescription.patient}
                  </option>
                ))}
              </select>

              <label className={styles.fieldLabel} htmlFor="demo-outcome">
                Simulated outcome
              </label>
              <select
                className={styles.selectField}
                id="demo-outcome"
                onChange={(event) => {
                const value = event.currentTarget.value;
                if (value === "Verified" || value === "Unverified") {
                  setSelectedOutcome(value);
                }
                }}
                value={selectedOutcome}
              >
                <option value="Verified">Verified (demo result)</option>
                <option value="Unverified">Unverified (demo result)</option>
              </select>

              <button
                className={styles.primaryAction}
                onClick={runDemoVerification}
                type="button"
              >
                <DashboardIcon name="shield" />
                Run demo verification
              </button>

              {verificationResult ? (
                <div
                  className={`${styles.verificationResult} ${verificationResult.outcome === "Verified" ? styles.resultVerified : styles.resultUnverified}`}
                  role="status"
                >
                  <DashboardIcon
                    name={
                      verificationResult.outcome === "Verified"
                        ? "check"
                        : "close"
                    }
                  />
                  <span>
                    <strong>
                      {verificationResult.outcome === "Verified"
                        ? "Mock result: verified"
                        : "Mock result: unverified"}
                    </strong>
                    <small>
                      {verificationResult.reference} · Simulated only; no
                      prescription was checked.
                    </small>
                  </span>
                </div>
              ) : null}
            </section>

            <section
              aria-labelledby="dispensing-heading"
              className={`${sharedStyles.panel} ${styles.pharmacyPanel}`}
            >
              <PanelHeading
                action={
                  <Link
                    className={sharedStyles.subtleLink}
                    href="/pharmacy/dispensing"
                  >
                    Dispensing
                    <DashboardIcon name="chevron" />
                  </Link>
                }
                eyebrow="Mock quantities"
                id="dispensing-heading"
                title="Dispensing in progress"
              />
              <div className={styles.dispensingList}>
                {dispensing.map((entry) => {
                  const remaining =
                    entry.prescribedQuantity - entry.dispensedQuantity;
                  return (
                    <article
                      className={styles.dispensingRow}
                      key={entry.reference}
                    >
                      <span className={styles.dispensingIcon}>
                        <DashboardIcon name="prescriptions" />
                      </span>
                      <span className={styles.dispensingDetails}>
                        <strong>{entry.medication}</strong>
                        <small>
                          {entry.reference} · Sample only
                        </small>
                        <span className={styles.quantitySummary}>
                          <span>
                            {entry.dispensedQuantity} of{" "}
                            {entry.prescribedQuantity} sample units
                          </span>
                          <span>{remaining} remaining</span>
                        </span>
                      </span>
                      <span
                        className={`${styles.dispensingStatus} ${entry.status === "Completed" ? styles.completed : styles.inProgress}`}
                      >
                        {entry.status}
                      </span>
                      {entry.status === "Completed" ? (
                        <span className={styles.completeLabel}>
                          <DashboardIcon name="check" />
                          Demo complete
                        </span>
                      ) : (
                        <button
                          aria-label={`Advance demo dispensing for ${entry.reference}`}
                          className={styles.dispenseButton}
                          onClick={() =>
                            advanceDemoDispensing(entry.reference)
                          }
                          type="button"
                        >
                          Advance demo
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
              <p className={styles.sectionFootnote}>
                Advancing a sample entry only changes its local demo quantity.
              </p>
            </section>
          </div>

          <section
            aria-labelledby="pharmacy-activity-heading"
            className={`${sharedStyles.panel} ${styles.pharmacyPanel} ${styles.activityPanel}`}
          >
            <PanelHeading
              action={
                <span className={styles.sampleLabel}>Sample timeline</span>
              }
              eyebrow="Fictional pharmacy events"
              id="pharmacy-activity-heading"
              title="Recent activity"
            />
            <ol className={styles.activityList}>
              {activity.map((item, index) => (
                <li className={styles.activityItem} key={item.id}>
                  <span className={styles.activityIcon}>
                    <DashboardIcon name={item.icon} />
                  </span>
                  <span className={styles.activityCopy}>
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                    <time>{item.time}</time>
                  </span>
                  <span aria-hidden="true" className={styles.activityRail}>
                    {index < activity.length - 1 ? <span /> : null}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <footer className={styles.dashboardFooter}>
            <span>
              <DashboardIcon name="shield" />
              Fictional pharmacy demo — no real prescription operations.
            </span>
            <Link href="/pharmacy/settings">Pharmacy workspace settings</Link>
          </footer>
        </main>
      </div>
    </div>
  );
}
