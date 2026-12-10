"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { DashboardSidebar } from "../../dashboard/dashboard-sidebar";
import { DashboardIcon, type DashboardIconName } from "./dashboard-icon";
import {
  patientHealthRecords,
  patientPrescriptions,
} from "../patient-demo-data";
import {
  DEMO_TODAY,
  usePatientDemo,
} from "../patient-demo-context";
import { patientNavigationGroups } from "../patient-navigation";
import { PatientWellnessForm } from "../patient-wellness-form";
import featureStyles from "../patient-features.module.css";
import styles from "./patient-dashboard.module.css";

const recentActivity = [
  {
    id: "activity-1",
    title: "Wellness visit added",
    detail: "Sample record · Dec 02",
    icon: "records" as const,
  },
  {
    id: "activity-2",
    title: "Prescription updated",
    detail: "Medication sample A · Dec 02",
    icon: "prescriptions" as const,
  },
  {
    id: "activity-3",
    title: "Appointment scheduled",
    detail: "Primary care · Nov 28",
    icon: "appointments" as const,
  },
];

function StatCard({
  label,
  value,
  detail,
  icon,
  accent,
}: {
  label: string;
  value: string;
  detail: string;
  icon: DashboardIconName;
  accent: "teal" | "blue" | "green" | "sand";
}) {
  return (
    <article className={styles.statCard}>
      <div className={styles.statTopline}>
        <span className={styles.statLabel}>{label}</span>
        <span className={`${styles.statIcon} ${styles[accent]}`}>
          <DashboardIcon name={icon} />
        </span>
      </div>
      <p className={styles.statValue}>{value}</p>
      <p className={styles.statDetail}>{detail}</p>
    </article>
  );
}

function CardHeading({
  eyebrow,
  title,
  action,
  headingId,
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
  headingId?: string;
}) {
  return (
    <div className={styles.cardHeading}>
      <div>
        {eyebrow ? <p className={styles.cardEyebrow}>{eyebrow}</p> : null}
        <h2 id={headingId}>{title}</h2>
      </div>
      {action}
    </div>
  );
}

function getAppointmentDateParts(dateValue: string) {
  const date = new Date(`${dateValue}T12:00:00`);
  return {
    month: new Intl.DateTimeFormat("en", { month: "short" })
      .format(date)
      .toUpperCase(),
    day: new Intl.DateTimeFormat("en", { day: "2-digit" }).format(date),
    weekday: new Intl.DateTimeFormat("en", { weekday: "short" })
      .format(date)
      .toUpperCase(),
    full: new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
    }).format(date),
  };
}

export function PatientDashboard() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [recordSearch, setRecordSearch] = useState("");
  const { state, isReady, storageNotice } = usePatientDemo();
  const today = DEMO_TODAY;
  const upcomingAppointments = state.appointments
    .filter((appointment) => appointment.date >= today)
    .sort((left, right) =>
      `${left.date} ${left.time}`.localeCompare(`${right.date} ${right.time}`),
    );
  const nextAppointment = upcomingAppointments[0];
  const pendingAccessRequests = state.accessRequests.filter(
    (request) => request.status === "pending",
  ).length;
  const checkInSaved = state.checkIns.some((checkIn) => checkIn.date === today);

  const filteredRecords = useMemo(() => {
    const query = recordSearch.trim().toLowerCase();
    if (!query) return patientHealthRecords;

    return patientHealthRecords.filter((record) =>
      [
        record.type,
        record.date,
        record.provider,
        record.category,
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [recordSearch]);

  return (
    <div className={styles.dashboard}>
      {mobileNavigationOpen ? (
        <button
          aria-label="Close navigation"
          className={styles.mobileOverlay}
          onClick={() => setMobileNavigationOpen(false)}
          type="button"
        />
      ) : null}

      <DashboardSidebar
        activeHref="/patient/dashboard"
        brandHref="/patient/dashboard"
        groups={patientNavigationGroups}
        isOpen={mobileNavigationOpen}
        onNavigate={() => setMobileNavigationOpen(false)}
        sidebarId="patient-sidebar"
        workspace="Patient"
      />

      <div className={styles.dashboardMain}>
        <header className={styles.topbar}>
          <div className={styles.topbarTitle}>
            <button
              aria-controls="patient-sidebar"
              aria-expanded={mobileNavigationOpen}
              aria-label={mobileNavigationOpen ? "Close menu" : "Open menu"}
              className={styles.mobileMenuButton}
              onClick={() => setMobileNavigationOpen((open) => !open)}
              type="button"
            >
              <DashboardIcon name={mobileNavigationOpen ? "close" : "menu"} />
            </button>
            <div>
              <p className={styles.topbarEyebrow}>Patient workspace</p>
              <h1>Overview</h1>
            </div>
          </div>

          <div className={styles.topbarActions}>
            <label className={styles.searchBox}>
              <DashboardIcon name="search" />
              <input
                aria-label="Search recent health records"
                onChange={(event) => setRecordSearch(event.target.value)}
                placeholder="Search records"
                type="search"
                value={recordSearch}
              />
            </label>
            <div className={styles.notificationWrap}>
              <button
                aria-expanded={notificationsOpen}
                aria-label={
                  notificationsOpen
                    ? "Close notifications"
                    : "Open notifications"
                }
                className={styles.iconButton}
                onClick={() => setNotificationsOpen((open) => !open)}
                type="button"
              >
                <DashboardIcon name={notificationsOpen ? "close" : "bell"} />
                <span aria-hidden="true" className={styles.notificationDot} />
              </button>
              {notificationsOpen ? (
                <div className={styles.notificationPopover} role="status">
                  <strong>
                    {pendingAccessRequests > 0
                      ? `${pendingAccessRequests} doctor access request${pendingAccessRequests === 1 ? "" : "s"} to review`
                      : "You’re all caught up"}
                  </strong>
                  <span>
                    {pendingAccessRequests > 0
                      ? "Review the fictional request and choose whether to approve it."
                      : nextAppointment
                        ? `Your next sample appointment is ${getAppointmentDateParts(nextAppointment.date).full} at ${nextAppointment.time}.`
                        : "You have no upcoming sample appointments."}
                  </span>
                  <Link
                    href={
                      pendingAccessRequests > 0
                        ? "/patient/access-requests"
                        : "/patient/appointments"
                    }
                    onClick={() => setNotificationsOpen(false)}
                  >
                    {pendingAccessRequests > 0
                      ? "Review access requests"
                      : "View appointments"}
                  </Link>
                </div>
              ) : null}
            </div>
            <Link
              aria-label="Open sample patient profile"
              className={styles.profileButton}
              href="/patient/profile"
            >
              <span aria-hidden="true" className={styles.profileAvatar}>
                AM
              </span>
              <span className={styles.profileName}>Alex Morgan</span>
              <DashboardIcon className={styles.profileChevron} name="chevron" />
            </Link>
          </div>
        </header>

        <main className={styles.content}>
          <div className={styles.demoNotice} role="note">
            <DashboardIcon name="shield" />
            <span>
              <strong>Demo dashboard</strong>
              <span>
                Sample content only. Not connected to a provider or health
                record system.
              </span>
            </span>
          </div>
          {!isReady ? (
            <p className={featureStyles.storageNotice} role="status">
              Loading this browser’s fictional demo state…
            </p>
          ) : null}
          {isReady && storageNotice ? (
            <p className={featureStyles.storageNotice} role="status">
              {storageNotice}
            </p>
          ) : null}

          <section aria-labelledby="welcome-title" className={styles.welcome}>
            <div>
              <p className={styles.welcomeEyebrow}>Wednesday, December 9</p>
              <h2 id="welcome-title">
                Welcome back, <span>Alex.</span>
              </h2>
              <p>
                Here’s a simple overview of your health and wellbeing.
              </p>
            </div>
            <Link className={styles.primaryButton} href="/patient/records">
              <DashboardIcon name="records" />
              View health records
              <DashboardIcon className={styles.buttonArrow} name="arrow" />
            </Link>
          </section>

          <section aria-label="Health overview" className={styles.statsGrid}>
            <StatCard
              accent="teal"
              detail="Sample records"
              icon="records"
              label="Health records"
              value="12"
            />
            <StatCard
              accent="blue"
              detail={
                nextAppointment
                  ? `Next: ${getAppointmentDateParts(nextAppointment.date).full}`
                  : "No upcoming demo visit"
              }
              icon="appointments"
              label="Appointments"
              value={`${upcomingAppointments.length} upcoming`}
            />
            <StatCard
              accent="green"
              detail="Sample prescriptions"
              icon="prescriptions"
              label="Active prescriptions"
              value="2"
            />
            <StatCard
              accent="sand"
              detail="A moment for yourself"
              icon="wellness"
              label="Wellness check-in"
              value={checkInSaved ? "Completed" : "Due today"}
            />
          </section>

          <div className={styles.dashboardGrid}>
            <div className={styles.primaryColumn}>
              <section
                aria-labelledby="appointment-title"
                className={styles.panel}
              >
                <CardHeading
                  action={
                    <Link
                      className={styles.subtleLink}
                      href="/patient/appointments"
                    >
                      All appointments
                      <DashboardIcon name="chevron" />
                    </Link>
                  }
                  eyebrow="Your care"
                  headingId="appointment-title"
                  title="Upcoming appointment"
                />
                {nextAppointment ? (
                  <div className={styles.appointmentCard}>
                    <div className={styles.appointmentDate}>
                      <span>
                        {getAppointmentDateParts(nextAppointment.date).month}
                      </span>
                      <strong>
                        {getAppointmentDateParts(nextAppointment.date).day}
                      </strong>
                      <span>
                        {getAppointmentDateParts(nextAppointment.date).weekday}
                      </span>
                    </div>
                    <div className={styles.appointmentDetails}>
                      <span className={styles.statusPill}>
                        <span />
                        Upcoming · Demo
                      </span>
                      <h2>{nextAppointment.doctor}</h2>
                      <p>{nextAppointment.specialty}</p>
                      <div className={styles.appointmentMeta}>
                        <span>
                          <DashboardIcon name="clock" />
                          {nextAppointment.time}
                        </span>
                        <span>{nextAppointment.location}</span>
                      </div>
                    </div>
                    <Link
                      aria-label="View sample appointment details"
                      className={styles.roundAction}
                      href="/patient/appointments"
                    >
                      <DashboardIcon name="arrow" />
                    </Link>
                  </div>
                ) : (
                  <div className={styles.noResults}>
                    <span>No upcoming sample appointments.</span>
                    <Link href="/patient/appointments">Book a demo visit</Link>
                  </div>
                )}
              </section>

              <section
                aria-labelledby="records-title"
                className={styles.panel}
              >
                <CardHeading
                  action={
                    <Link className={styles.subtleLink} href="/patient/records">
                      View all records
                      <DashboardIcon name="chevron" />
                    </Link>
                  }
                  eyebrow="Your information"
                  headingId="records-title"
                  title="Recent health records"
                />
                <div className={styles.recordList}>
                  <div className={styles.recordHeader} aria-hidden="true">
                    <span>Record</span>
                    <span>Date added</span>
                    <span>Provider</span>
                    <span />
                  </div>
                  {filteredRecords.length ? (
                    filteredRecords.map((record) => (
                      <div className={styles.recordRow} key={record.id}>
                        <div className={styles.recordName}>
                          <span className={styles.recordTypeIcon}>
                            <DashboardIcon name="records" />
                          </span>
                          <span>
                            <strong>{record.type}</strong>
                            <small>{record.category} · Sample record</small>
                          </span>
                        </div>
                        <span className={styles.recordDate}>{record.date}</span>
                        <span className={styles.recordProvider}>
                          {record.provider}
                        </span>
                        <Link
                          aria-label={`View ${record.type}`}
                          className={styles.recordAction}
                          href="/patient/records"
                        >
                          <DashboardIcon name="chevron" />
                        </Link>
                      </div>
                    ))
                  ) : (
                    <div className={styles.noResults} role="status">
                      <span>No sample records match “{recordSearch}”.</span>
                      <button
                        onClick={() => setRecordSearch("")}
                        type="button"
                      >
                        Clear search
                      </button>
                    </div>
                  )}
                </div>
                <span className={styles.sampleFootnote}>
                  Search filters the sample records shown here.
                </span>
              </section>
            </div>

            <div className={styles.secondaryColumn}>
              <section
                aria-labelledby="wellness-title"
                className={`${styles.panel} ${styles.wellnessPanel}`}
              >
                <CardHeading
                  eyebrow="A daily pause"
                  headingId="wellness-title"
                  title="Wellness check-in"
                />
                <p className={styles.panelDescription}>
                  How are you feeling today? Your answers stay in this demo.
                </p>
                <PatientWellnessForm />
              </section>

              <section
                aria-labelledby="prescriptions-title"
                className={styles.panel}
              >
                <CardHeading
                  action={
                    <Link
                      aria-label="View all sample prescriptions"
                      className={styles.iconTextLink}
                      href="/patient/prescriptions"
                    >
                      See all
                    </Link>
                  }
                  eyebrow="Medication overview"
                  headingId="prescriptions-title"
                  title="Recent prescriptions"
                />
                <div className={styles.prescriptionList}>
                  {patientPrescriptions.map((prescription) => (
                    <div className={styles.prescriptionRow} key={prescription.id}>
                      <span className={styles.prescriptionIcon}>
                        <DashboardIcon name="prescriptions" />
                      </span>
                      <span className={styles.prescriptionDetails}>
                        <strong>{prescription.name}</strong>
                        <small>Added {prescription.date}</small>
                      </span>
                      <span
                        className={`${styles.prescriptionStatus} ${prescription.status === "Active" ? styles.statusActive : styles.statusReview}`}
                      >
                        {prescription.status}
                      </span>
                    </div>
                  ))}
                </div>
                <Link
                  className={styles.panelFooterLink}
                  href="/patient/prescriptions"
                >
                  View prescription details
                  <DashboardIcon name="arrow" />
                </Link>
              </section>
            </div>
          </div>

          <section
            aria-labelledby="activity-title"
            className={`${styles.panel} ${styles.activityPanel}`}
          >
            <CardHeading
              action={
                <span className={styles.activityNote}>
                  <DashboardIcon name="activity" />
                  Recent updates
                </span>
              }
              eyebrow="Your timeline"
              headingId="activity-title"
              title="Recent activity"
            />
            <ol className={styles.activityList}>
              {recentActivity.map((item, index) => (
                <li className={styles.activityItem} key={item.id}>
                  <span className={styles.activityIcon}>
                    <DashboardIcon name={item.icon} />
                  </span>
                  <span className={styles.activityCopy}>
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </span>
                  <span className={styles.activityLine} aria-hidden="true">
                    {index < recentActivity.length - 1 ? <span /> : null}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <footer className={styles.dashboardFooter}>
            <span>
              <DashboardIcon name="shield" />
              Sample experience — no live health information is shown.
            </span>
            <Link href="/patient/settings">Dashboard settings</Link>
          </footer>
        </main>
      </div>
    </div>
  );
}
