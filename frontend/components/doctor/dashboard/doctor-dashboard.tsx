"use client";

import Link from "next/link";
import {
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  DashboardSidebar,
  type DashboardNavigationGroup,
} from "../../dashboard/dashboard-sidebar";
import {
  DashboardIcon,
  type DashboardIconName,
} from "../../patient/dashboard/dashboard-icon";
import sharedStyles from "../../patient/dashboard/patient-dashboard.module.css";
import styles from "./doctor-dashboard.module.css";

type AppointmentStatus = "Upcoming" | "Completed";
type AppointmentFilter = "All" | AppointmentStatus;

type SampleAppointment = {
  id: string;
  time: string;
  patientName: string;
  patientId: string;
  appointmentType: string;
  status: AppointmentStatus;
};

type SamplePatient = {
  id: string;
  name: string;
  lastVisit: string;
  appointment: string;
  appointmentStatus: "Scheduled" | "Completed" | "No visit planned";
};

type SampleActivity = {
  id: string;
  title: string;
  detail: string;
  time: string;
  icon: DashboardIconName;
};

type PendingWorkflow = {
  id: string;
  title: string;
  detail: string;
  href: string;
  icon: DashboardIconName;
};

const navigationGroups: DashboardNavigationGroup[] = [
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

const appointments: SampleAppointment[] = [
  {
    id: "demo-appt-201",
    time: "9:00 AM",
    patientName: "Jordan Example",
    patientId: "DEMO-PT-104",
    appointmentType: "Follow-up visit",
    status: "Completed",
  },
  {
    id: "demo-appt-202",
    time: "10:15 AM",
    patientName: "Riley Sample",
    patientId: "DEMO-PT-108",
    appointmentType: "Wellness consultation",
    status: "Completed",
  },
  {
    id: "demo-appt-203",
    time: "1:30 PM",
    patientName: "Casey Demo",
    patientId: "DEMO-PT-112",
    appointmentType: "Primary care visit",
    status: "Upcoming",
  },
  {
    id: "demo-appt-204",
    time: "3:00 PM",
    patientName: "Morgan Placeholder",
    patientId: "DEMO-PT-119",
    appointmentType: "Care review",
    status: "Upcoming",
  },
];

const patients: SamplePatient[] = [
  {
    id: "DEMO-PT-104",
    name: "Jordan Example",
    lastVisit: "Dec 09, 2026",
    appointment: "9:00 AM today",
    appointmentStatus: "Completed",
  },
  {
    id: "DEMO-PT-108",
    name: "Riley Sample",
    lastVisit: "Dec 09, 2026",
    appointment: "10:15 AM today",
    appointmentStatus: "Completed",
  },
  {
    id: "DEMO-PT-112",
    name: "Casey Demo",
    lastVisit: "Nov 25, 2026",
    appointment: "1:30 PM today",
    appointmentStatus: "Scheduled",
  },
  {
    id: "DEMO-PT-119",
    name: "Morgan Placeholder",
    lastVisit: "Nov 18, 2026",
    appointment: "3:00 PM today",
    appointmentStatus: "Scheduled",
  },
];

const activity: SampleActivity[] = [
  {
    id: "demo-activity-1",
    title: "Sample appointment completed",
    detail: "Jordan Example · DEMO-PT-104",
    time: "Today · 9:42 AM",
    icon: "appointments",
  },
  {
    id: "demo-activity-2",
    title: "Sample prescription issued",
    detail: "Medication sample C · DEMO-PT-108",
    time: "Today · 9:48 AM",
    icon: "prescriptions",
  },
  {
    id: "demo-activity-3",
    title: "Sample health record updated",
    detail: "Visit summary · DEMO-PT-104",
    time: "Today · 10:02 AM",
    icon: "records",
  },
];

const pendingWorkflows: PendingWorkflow[] = [
  {
    id: "workflow-follow-up",
    title: "Appointment follow-up",
    detail: "Sample task · Riley Sample",
    href: "/doctor/appointments",
    icon: "appointments",
  },
  {
    id: "workflow-prescription",
    title: "Prescription review",
    detail: "Sample task · Medication sample D",
    href: "/doctor/prescriptions",
    icon: "prescriptions",
  },
  {
    id: "workflow-record",
    title: "Health record review",
    detail: "Sample task · Visit summary",
    href: "/doctor/records",
    icon: "records",
  },
];

const appointmentFilters: AppointmentFilter[] = [
  "All",
  "Upcoming",
  "Completed",
];

const subscribeToDate = () => () => {};
const getTodayLabel = () =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
const getServerTodayLabel = () => "Today";

function DoctorMetric({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string;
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
  action,
  id,
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
  id?: string;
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

export function DoctorDashboard() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [patientSearch, setPatientSearch] = useState("");
  const [appointmentFilter, setAppointmentFilter] =
    useState<AppointmentFilter>("All");
  const todayLabel = useSyncExternalStore(
    subscribeToDate,
    getTodayLabel,
    getServerTodayLabel,
  );

  const visibleAppointments = useMemo(
    () =>
      appointmentFilter === "All"
        ? appointments
        : appointments.filter(
            (appointment) => appointment.status === appointmentFilter,
          ),
    [appointmentFilter],
  );

  const visiblePatients = useMemo(() => {
    const query = patientSearch.trim().toLowerCase();
    if (!query) return patients;

    return patients.filter((patient) =>
      [patient.name, patient.id, patient.lastVisit, patient.appointment].some(
        (value) => value.toLowerCase().includes(query),
      ),
    );
  }, [patientSearch]);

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
        activeHref="/doctor/dashboard"
        brandHref="/doctor/dashboard"
        groups={navigationGroups}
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
              <p className={sharedStyles.topbarEyebrow}>Doctor workspace</p>
              <h1>Overview</h1>
            </div>
          </div>

          <div className={sharedStyles.topbarActions}>
            <label className={sharedStyles.searchBox}>
              <DashboardIcon name="search" />
              <input
                aria-label="Search sample patients"
                onChange={(event) => setPatientSearch(event.target.value)}
                placeholder="Search patients"
                type="search"
                value={patientSearch}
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
                  <strong>Sample workspace update</strong>
                  <span>
                    Two fictional appointments are marked upcoming today.
                  </span>
                  <Link
                    href="/doctor/appointments"
                    onClick={() => setNotificationsOpen(false)}
                  >
                    View sample schedule
                  </Link>
                </div>
              ) : null}
            </div>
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
              <span className={sharedStyles.profileName}>Dr. Maya Chen</span>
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
              <strong>Doctor dashboard demo</strong>
              <span>
                All names, IDs, appointments, and workflows are fictional
                sample data. No provider systems are connected.
              </span>
            </span>
          </div>

          <section aria-labelledby="doctor-welcome" className={styles.welcome}>
            <div>
              <p className={styles.dateLabel}>{todayLabel}</p>
              <h2 id="doctor-welcome">
                Welcome to your workspace, <span>Dr. Chen.</span>
              </h2>
              <p>
                A clear view of today’s sample schedule and workflow items.
              </p>
            </div>
            <span className={styles.workspaceBadge}>
              <span />
              Sample workspace
            </span>
          </section>

          <section
            aria-label="Doctor workspace summary"
            className={styles.metricGrid}
          >
            <DoctorMetric
              detail="Across today’s sample schedule"
              icon="appointments"
              label="Today's appointments"
              tone="teal"
              value="4"
            />
            <DoctorMetric
              detail="Across this sample week"
              icon="clock"
              label="Upcoming appointments"
              tone="blue"
              value="6"
            />
            <DoctorMetric
              detail="Fictional demo profiles"
              icon="profile"
              label="Sample patients"
              tone="green"
              value="24"
            />
            <DoctorMetric
              detail="Sample workflow items"
              icon="prescriptions"
              label="Prescription reviews"
              tone="sand"
              value="3"
            />
          </section>

          <div className={styles.dashboardColumns}>
            <div className={styles.mainColumn}>
              <section
                aria-labelledby="schedule-heading"
                className={`${sharedStyles.panel} ${styles.doctorPanel}`}
              >
                <PanelHeading
                  action={
                    <Link
                      className={sharedStyles.subtleLink}
                      href="/doctor/appointments"
                    >
                      Full schedule
                      <DashboardIcon name="chevron" />
                    </Link>
                  }
                  eyebrow="Today · Sample schedule"
                  id="schedule-heading"
                  title="Today's appointments"
                />
                <div
                  aria-label="Filter appointments by status"
                  className={styles.filterGroup}
                  role="group"
                >
                  {appointmentFilters.map((filter) => (
                    <button
                      aria-pressed={appointmentFilter === filter}
                      className={`${styles.filterButton} ${appointmentFilter === filter ? styles.filterActive : ""}`}
                      key={filter}
                      onClick={() => setAppointmentFilter(filter)}
                      type="button"
                    >
                      {filter}
                      {filter === "All" ? (
                        <span>{appointments.length}</span>
                      ) : (
                        <span>
                          {
                            appointments.filter(
                              (appointment) => appointment.status === filter,
                            ).length
                          }
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <div className={styles.scheduleList} aria-live="polite">
                  {visibleAppointments.length ? (
                    visibleAppointments.map((appointment) => (
                      <article
                        className={styles.scheduleRow}
                        key={appointment.id}
                      >
                        <time className={styles.scheduleTime}>
                          <DashboardIcon name="clock" />
                          {appointment.time}
                        </time>
                        <div className={styles.schedulePatient}>
                          <strong>{appointment.patientName}</strong>
                          <span>
                            Fictional ID: {appointment.patientId}
                          </span>
                        </div>
                        <span className={styles.appointmentType}>
                          {appointment.appointmentType}
                        </span>
                        <span
                          className={`${styles.appointmentStatus} ${appointment.status === "Completed" ? styles.completed : styles.upcoming}`}
                        >
                          <span />
                          {appointment.status}
                        </span>
                        <Link
                          aria-label={`View sample details for ${appointment.patientName}'s appointment`}
                          className={styles.viewAction}
                          href={`/doctor/appointments?item=${appointment.id}`}
                        >
                          View
                          <DashboardIcon name="arrow" />
                        </Link>
                      </article>
                    ))
                  ) : (
                    <p className={styles.emptyState} role="status">
                      No sample appointments in this filter.
                    </p>
                  )}
                </div>
                <p className={styles.sectionFootnote}>
                  These entries are fictional and do not represent real
                  appointments.
                </p>
              </section>

              <section
                aria-labelledby="patients-heading"
                className={`${sharedStyles.panel} ${styles.doctorPanel}`}
              >
                <PanelHeading
                  action={
                    <Link
                      className={sharedStyles.subtleLink}
                      href="/doctor/patients"
                    >
                      All sample patients
                      <DashboardIcon name="chevron" />
                    </Link>
                  }
                  eyebrow="Fictional demo profiles"
                  id="patients-heading"
                  title="Patient list"
                />
                <div className={styles.patientTable}>
                  <div className={styles.patientTableHead} aria-hidden="true">
                    <span>Patient</span>
                    <span>Last visit</span>
                    <span>Appointment</span>
                    <span />
                  </div>
                  {visiblePatients.length ? (
                    visiblePatients.map((patient) => (
                      <article
                        className={styles.patientRow}
                        key={patient.id}
                      >
                        <div className={styles.patientIdentity}>
                          <span aria-hidden="true" className={styles.patientInitials}>
                            {patient.name
                              .split(" ")
                              .map((part) => part[0])
                              .join("")
                              .slice(0, 2)}
                          </span>
                          <span>
                            <strong>{patient.name}</strong>
                            <small>
                              Fictional patient ID: {patient.id}
                            </small>
                          </span>
                        </div>
                        <span className={styles.patientVisit}>
                          <small>Last visit</small>
                          {patient.lastVisit}
                        </span>
                        <span className={styles.patientAppointment}>
                          <small>Appointment status</small>
                          <span
                            className={`${styles.patientStatus} ${patient.appointmentStatus === "Completed" ? styles.completed : patient.appointmentStatus === "Scheduled" ? styles.upcoming : styles.noAppointment}`}
                          >
                            {patient.appointmentStatus}
                          </span>
                          <span className={styles.appointmentTime}>
                            {patient.appointment}
                          </span>
                        </span>
                        <Link
                          aria-label={`View demo placeholder for ${patient.name}`}
                          className={styles.viewPatient}
                          href={`/doctor/patients?patient=${patient.id}`}
                        >
                          View patient
                          <DashboardIcon name="chevron" />
                        </Link>
                      </article>
                    ))
                  ) : (
                    <div className={styles.emptyState} role="status">
                      <span>
                        No fictional patients match “{patientSearch}”.
                      </span>
                      <button
                        onClick={() => setPatientSearch("")}
                        type="button"
                      >
                        Clear search
                      </button>
                    </div>
                  )}
                </div>
                <p className={styles.sectionFootnote}>
                  Search filters the fictional patient profiles shown here.
                </p>
              </section>
            </div>

            <aside aria-label="Sample workflow and recent activity" className={styles.sideColumn}>
              <section
                aria-labelledby="pending-heading"
                className={`${sharedStyles.panel} ${styles.doctorPanel}`}
              >
                <PanelHeading
                  eyebrow="Non-clinical demo items"
                  id="pending-heading"
                  title="Pending workflow"
                />
                <p className={styles.workflowNotice}>
                  Sample workflow tasks only — not clinical alerts or
                  recommendations.
                </p>
                <ul className={styles.workflowList}>
                  {pendingWorkflows.map((workflow) => (
                    <li className={styles.workflowItem} key={workflow.id}>
                      <span className={styles.workflowIcon}>
                        <DashboardIcon name={workflow.icon} />
                      </span>
                      <span className={styles.workflowText}>
                        <strong>{workflow.title}</strong>
                        <small>{workflow.detail}</small>
                        <span>Sample task</span>
                      </span>
                      <Link
                        aria-label={`Open ${workflow.title} demo placeholder`}
                        className={styles.workflowAction}
                        href={workflow.href}
                      >
                        <DashboardIcon name="chevron" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>

              <section
                aria-labelledby="activity-heading"
                className={`${sharedStyles.panel} ${styles.doctorPanel}`}
              >
                <PanelHeading
                  action={
                    <span className={styles.sampleLabel}>Sample timeline</span>
                  }
                  eyebrow="Workspace activity"
                  id="activity-heading"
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
            </aside>
          </div>

          <footer className={styles.dashboardFooter}>
            <span>
              <DashboardIcon name="shield" />
              Fictional sample workspace — no clinical operations are
              performed.
            </span>
            <Link href="/doctor/settings">Doctor workspace settings</Link>
          </footer>
        </main>
      </div>
    </div>
  );
}
