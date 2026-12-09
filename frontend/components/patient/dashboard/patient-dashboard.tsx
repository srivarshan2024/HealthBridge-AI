"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  DashboardSidebar,
  type DashboardNavigationGroup,
} from "../../dashboard/dashboard-sidebar";
import {
  DashboardIcon,
  type DashboardIconName,
} from "./dashboard-icon";
import styles from "./patient-dashboard.module.css";

type HealthRecord = {
  id: string;
  type: string;
  date: string;
  provider: string;
  category: string;
};

type Prescription = {
  id: string;
  name: string;
  date: string;
  status: "Active" | "Review due";
};

type Mood = "Great" | "Okay" | "Low";
type SleepQuality = "Restful" | "Fair" | "Poor";

const navigationGroups: DashboardNavigationGroup[] = [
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
    label: "Account",
    links: [
      { label: "Profile", href: "/patient/profile", icon: "profile" },
      { label: "Settings", href: "/patient/settings", icon: "settings" },
    ],
  },
];

const healthRecords: HealthRecord[] = [
  {
    id: "record-1",
    type: "Wellness visit summary",
    date: "Dec 02, 2026",
    provider: "Dr. Maya Chen",
    category: "Visit",
  },
  {
    id: "record-2",
    type: "Routine blood panel",
    date: "Nov 24, 2026",
    provider: "Sample Diagnostics",
    category: "Lab",
  },
  {
    id: "record-3",
    type: "Immunization record",
    date: "Oct 18, 2026",
    provider: "Care provider (sample)",
    category: "Health",
  },
];

const prescriptions: Prescription[] = [
  {
    id: "prescription-1",
    name: "Medication sample A",
    date: "Dec 02, 2026",
    status: "Active",
  },
  {
    id: "prescription-2",
    name: "Medication sample B",
    date: "Nov 12, 2026",
    status: "Review due",
  },
];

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

export function PatientDashboard() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [recordSearch, setRecordSearch] = useState("");
  const [mood, setMood] = useState<Mood>("Okay");
  const [energy, setEnergy] = useState(3);
  const [sleepQuality, setSleepQuality] = useState<SleepQuality>("Fair");
  const [checkInSaved, setCheckInSaved] = useState(false);

  const filteredRecords = useMemo(() => {
    const query = recordSearch.trim().toLowerCase();
    if (!query) return healthRecords;

    return healthRecords.filter((record) =>
      [
        record.type,
        record.date,
        record.provider,
        record.category,
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [recordSearch]);

  function saveCheckIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckInSaved(true);
  }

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
        groups={navigationGroups}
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
                  <strong>You’re all caught up</strong>
                  <span>
                    Your next sample appointment is Tue, Dec 15 at 10:30 AM.
                  </span>
                  <Link
                    href="/patient/appointments"
                    onClick={() => setNotificationsOpen(false)}
                  >
                    View appointments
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
              detail="Next: Tue, Dec 15"
              icon="appointments"
              label="Appointments"
              value="1 upcoming"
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
                <div className={styles.appointmentCard}>
                  <div className={styles.appointmentDate}>
                    <span>DEC</span>
                    <strong>15</strong>
                    <span>TUE</span>
                  </div>
                  <div className={styles.appointmentDetails}>
                    <span className={styles.statusPill}>
                      <span />
                      Upcoming
                    </span>
                    <h2>Dr. Maya Chen</h2>
                    <p>Primary care · Sample provider</p>
                    <div className={styles.appointmentMeta}>
                      <span>
                        <DashboardIcon name="clock" />
                        10:30 AM
                      </span>
                      <span>In-person · Sample appointment</span>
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
                <form className={styles.checkInForm} onSubmit={saveCheckIn}>
                  <fieldset className={styles.choiceGroup}>
                    <legend>Mood</legend>
                    <div className={styles.moodChoices}>
                      {(["Great", "Okay", "Low"] as const).map((option) => (
                        <button
                          aria-pressed={mood === option}
                          className={styles.moodChoice}
                          key={option}
                          onClick={() => {
                            setMood(option);
                            setCheckInSaved(false);
                          }}
                          type="button"
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <div className={styles.rangeHeading}>
                    <label htmlFor="energy-level">Energy level</label>
                    <output htmlFor="energy-level">{energy} of 5</output>
                  </div>
                  <input
                    className={styles.energyRange}
                    id="energy-level"
                    max="5"
                    min="1"
                    onChange={(event) => {
                      setEnergy(Number(event.target.value));
                      setCheckInSaved(false);
                    }}
                    type="range"
                    value={energy}
                  />
                  <div aria-hidden="true" className={styles.rangeLabels}>
                    <span>Low</span>
                    <span>High</span>
                  </div>

                  <fieldset className={styles.choiceGroup}>
                    <legend>Sleep quality</legend>
                    <div className={styles.sleepChoices}>
                      {(["Restful", "Fair", "Poor"] as const).map((option) => (
                        <button
                          aria-pressed={sleepQuality === option}
                          className={`${styles.sleepChoice} ${sleepQuality === option ? styles.sleepSelected : ""}`}
                          key={option}
                          onClick={() => {
                            setSleepQuality(option);
                            setCheckInSaved(false);
                          }}
                          type="button"
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <button className={styles.submitCheckIn} type="submit">
                    {checkInSaved ? (
                      <>
                        <DashboardIcon name="check" />
                        Check-in saved
                      </>
                    ) : (
                      <>
                        Save check-in
                        <DashboardIcon name="arrow" />
                      </>
                    )}
                  </button>
                  {checkInSaved ? (
                    <p className={styles.confirmation} role="status">
                      <DashboardIcon name="check" />
                      Thanks for checking in. Your sample response is saved.
                    </p>
                  ) : null}
                </form>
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
                  {prescriptions.map((prescription) => (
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
