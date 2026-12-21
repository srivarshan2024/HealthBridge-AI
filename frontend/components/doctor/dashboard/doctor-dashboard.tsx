"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGetMe, apiListAppointments, apiListConsents, apiListPrescriptions } from "@/lib/api";
import { DashboardSidebar } from "../../dashboard/dashboard-sidebar";
import { DashboardIcon, type DashboardIconName } from "../../patient/dashboard/dashboard-icon";
import sharedStyles from "../../patient/dashboard/patient-dashboard.module.css";
import { doctorNavigationGroups } from "../doctor-navigation";
import styles from "./doctor-dashboard.module.css";

type AppointmentItem = { id: string; time: string; patientId: string; status: string; appointmentType: string };
type AppointmentFilter = "All" | "booked" | "completed" | "cancelled";

function DoctorMetric({ label, value, detail, icon, tone }: { label: string; value: string; detail: string; icon: DashboardIconName; tone: "teal" | "blue" | "green" | "sand"; }) {
  return (
    <article className={sharedStyles.statCard}>
      <div className={sharedStyles.statTopline}>
        <span className={sharedStyles.statLabel}>{label}</span>
        <span className={`${sharedStyles.statIcon} ${sharedStyles[tone]}`}><DashboardIcon name={icon} /></span>
      </div>
      <p className={sharedStyles.statValue}>{value}</p>
      <p className={sharedStyles.statDetail}>{detail}</p>
    </article>
  );
}

export function DoctorDashboard() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [appointmentFilter, setAppointmentFilter] = useState<AppointmentFilter>("All");

  const me = useQuery({ queryKey: ["me"], queryFn: () => apiGetMe() });
  const apptQ = useQuery({ queryKey: ["doctor", "appointments"], queryFn: apiListAppointments });
  const consentQ = useQuery({ queryKey: ["doctor", "consents"], queryFn: apiListConsents });
  const rxQ = useQuery({ queryKey: ["doctor", "prescriptions"], queryFn: apiListPrescriptions });

  const appointments = useMemo<AppointmentItem[]>(() => {
    const items = apptQ.data?.items ?? [];
    return items.map((a) => ({
      id: a.id,
      patientId: a.patient_id,
      time: new Date(a.slot).toLocaleString(),
      status: a.status,
      appointmentType: a.appointment_type,
    }));
  }, [apptQ.data]);

  const consentCount = useMemo(() => (consentQ.data?.items ?? []).filter((c) => c.status === "pending").length, [consentQ.data]);
  const rxCount = rxQ.data?.items?.length ?? 0;
  const loading = apptQ.isLoading || consentQ.isLoading || rxQ.isLoading;
  const visible = useMemo(() => appointmentFilter === "All" ? appointments : appointments.filter((a) => a.status === appointmentFilter), [appointmentFilter, appointments]);
  const todayCount = appointments.filter((a) => a.status === "booked").length;
  const doctorName = me.data?.name ?? "Doctor";

  return (
    <div className={`${sharedStyles.dashboard} ${styles.doctorDashboard}`}>
      {mobileNavigationOpen ? <button aria-label="Close navigation" className={sharedStyles.mobileOverlay} onClick={() => setMobileNavigationOpen(false)} type="button" /> : null}
      <DashboardSidebar activeHref="/doctor/dashboard" brandHref="/doctor/dashboard" groups={doctorNavigationGroups} isOpen={mobileNavigationOpen} onNavigate={() => setMobileNavigationOpen(false)} sidebarId="doctor-sidebar" workspace="Doctor" />
      <div className={sharedStyles.dashboardMain}>
        <header className={sharedStyles.topbar}>
          <div className={sharedStyles.topbarTitle}>
            <button aria-controls="doctor-sidebar" aria-expanded={mobileNavigationOpen} aria-label={mobileNavigationOpen ? "Close menu" : "Open menu"} className={sharedStyles.mobileMenuButton} onClick={() => setMobileNavigationOpen((o) => !o)} type="button"><DashboardIcon name={mobileNavigationOpen ? "close" : "menu"} /></button>
            <div><p className={sharedStyles.topbarEyebrow}>Doctor workspace</p><h1>Overview</h1></div>
          </div>
          <div className={sharedStyles.topbarActions}><Link className={sharedStyles.profileButton} href="/doctor/profile"><span aria-hidden="true" className={`${sharedStyles.profileAvatar} ${styles.doctorAvatar}`}>DR</span><span className={sharedStyles.profileName}>{doctorName}</span></Link></div>
        </header>
        <main className={sharedStyles.content}>
          <div className={sharedStyles.demoNotice} role="note"><DashboardIcon name="shield" /><span><strong>Live doctor workspace</strong><span>Appointments, consents, and prescriptions are loaded from the backend.</span></span></div>
          <section aria-labelledby="doctor-welcome" className={styles.welcome}><div><h2 id="doctor-welcome">Welcome, <span>{doctorName}.</span></h2><p>Manage patient access, records, and prescriptions from live data.</p></div></section>
          <section aria-label="Doctor summary" className={styles.metricGrid}>
            <DoctorMetric detail="Booked appointments" icon="appointments" label="Upcoming appointments" tone="teal" value={String(todayCount)} />
            <DoctorMetric detail="Awaiting your decision" icon="shield" label="Pending consent requests" tone="blue" value={String(consentCount)} />
            <DoctorMetric detail="Created by you" icon="prescriptions" label="Prescriptions" tone="green" value={String(rxCount)} />
            <DoctorMetric detail="Loaded from API" icon="profile" label="Appointments total" tone="sand" value={String(appointments.length)} />
          </section>
          <div className={styles.dashboardColumns}>
            <div className={styles.mainColumn}>
              <section aria-labelledby="schedule-heading" className={`${sharedStyles.panel} ${styles.doctorPanel}`}>
                <div className={sharedStyles.cardHeading}><div><p className={sharedStyles.cardEyebrow}>Schedule</p><h2 id="schedule-heading">Appointments</h2></div></div>
                <div aria-label="Filter appointments" className={styles.filterGroup} role="group">
                  {(["All", "booked", "completed", "cancelled"] as const).map((f) => (
                    <button aria-pressed={appointmentFilter === f} className={`${styles.filterButton} ${appointmentFilter === f ? styles.filterActive : ""}`} key={f} onClick={() => setAppointmentFilter(f)} type="button">{f}</button>
                  ))}
                </div>
                <div className={styles.scheduleList} aria-live="polite">
                  {loading ? <p className={styles.emptyState}>Loading appointments...</p> : visible.length ? visible.map((a) => (
                    <article className={styles.scheduleRow} key={a.id}>
                      <time className={styles.scheduleTime}><DashboardIcon name="clock" />{a.time}</time>
                      <div className={styles.schedulePatient}><strong>Patient</strong><span>ID: {a.patientId.slice(0, 8)}…</span></div>
                      <span className={styles.appointmentType}>{a.appointmentType}</span>
                      <span className={`${styles.appointmentStatus} ${a.status === "completed" ? styles.completed : styles.upcoming}`}>{a.status}</span>
                    </article>
                  )) : <p className={styles.emptyState} role="status">No appointments found.</p>}
                </div>
              </section>
            </div>
            <aside aria-label="Quick actions" className={styles.sideColumn}>
              <section className={`${sharedStyles.panel} ${styles.doctorPanel}`}>
                <div className={sharedStyles.cardHeading}><div><p className={sharedStyles.cardEyebrow}>Actions</p><h2>Quick links</h2></div></div>
                <ul className={styles.workflowList}>
                  <li className={styles.workflowItem}><span className={styles.workflowIcon}><DashboardIcon name="profile" /></span><span className={styles.workflowText}><strong>Patient access</strong><small>Lookup ABHA & request consent</small></span><Link aria-label="Open patients" className={styles.workflowAction} href="/doctor/patients"><DashboardIcon name="chevron" /></Link></li>
                  <li className={styles.workflowItem}><span className={styles.workflowIcon}><DashboardIcon name="records" /></span><span className={styles.workflowText}><strong>Health records</strong><small>View consented records</small></span><Link aria-label="Open records" className={styles.workflowAction} href="/doctor/records"><DashboardIcon name="chevron" /></Link></li>
                  <li className={styles.workflowItem}><span className={styles.workflowIcon}><DashboardIcon name="prescriptions" /></span><span className={styles.workflowText}><strong>Prescriptions</strong><small>Create and sign prescriptions</small></span><Link aria-label="Open prescriptions" className={styles.workflowAction} href="/doctor/prescriptions"><DashboardIcon name="chevron" /></Link></li>
                </ul>
              </section>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}
