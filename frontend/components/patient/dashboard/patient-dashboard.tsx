"use client";

import Link from "next/link";
import { startTransition, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGetMe, apiGetRecords, apiRequest } from "@/lib/api";
import { DashboardSidebar } from "../../dashboard/dashboard-sidebar";
import { DashboardIcon, type DashboardIconName } from "./dashboard-icon";
import { patientNavigationGroups } from "../patient-navigation";
import { PatientWellnessForm } from "../patient-wellness-form";
import featureStyles from "../patient-features.module.css";
import styles from "./patient-dashboard.module.css";

type Appointment = { id: string; doctor_id: string; slot: string; status: string; appointment_type: string };
type Prescription = { id: string; status: string; valid_to: string; items: Array<{ drug_code: string }> };
type Consent = { id: string; status: string };

function StatCard({ label, value, detail, icon, accent }: { label: string; value: string; detail: string; icon: DashboardIconName; accent: "teal" | "blue" | "green" | "sand"; }) {
  return (
    <article className={styles.statCard}>
      <div className={styles.statTopline}>
        <span className={styles.statLabel}>{label}</span>
        <span className={`${styles.statIcon} ${styles[accent]}`}><DashboardIcon name={icon} /></span>
      </div>
      <p className={styles.statValue}>{value}</p>
      <p className={styles.statDetail}>{detail}</p>
    </article>
  );
}
function CardHeading({ eyebrow, title, action, headingId }: { eyebrow?: string; title: string; action?: ReactNode; headingId?: string; }) {
  return (<div className={styles.cardHeading}><div>{eyebrow ? <p className={styles.cardEyebrow}>{eyebrow}</p> : null}<h2 id={headingId}>{title}</h2></div>{action}</div>);
}
import type { ReactNode } from "react";

function getAppointmentDateParts(dateValue: string) {
  const date = new Date(dateValue);
  return {
    month: new Intl.DateTimeFormat("en", { month: "short" }).format(date).toUpperCase(),
    day: new Intl.DateTimeFormat("en", { day: "2-digit" }).format(date),
    weekday: new Intl.DateTimeFormat("en", { weekday: "short" }).format(date).toUpperCase(),
    full: new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date),
  };
}

export function PatientDashboard() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [recordSearch, setRecordSearch] = useState("");
  const [nowMs, setNowMs] = useState<number | null>(null);

  const me = useQuery({ queryKey: ["me"], queryFn: () => apiGetMe() });
  const records = useQuery({ queryKey: ["patient-records"], queryFn: () => apiGetRecords() });
  const appts = useQuery({ queryKey: ["appointments"], queryFn: () => apiRequest<{ items: Appointment[] }>("/api/v1/appointments") });
  const prescriptions = useQuery({ queryKey: ["prescriptions"], queryFn: () => apiRequest<{ items: Prescription[] }>("/api/v1/prescriptions") });
  const consents = useQuery({ queryKey: ["consents"], queryFn: () => apiRequest<{ items: Consent[] }>("/api/v1/consents") });
  const checkins = useQuery({ queryKey: ["checkins-summary"], queryFn: () => apiRequest<{ recent_checkins: Array<{ date: string; mood: string }> }>("/api/v1/checkins/summary") });

  const name = me.data?.name ?? "Patient";
  const firstName = name.split(" ")[0] || "there";
  const allRecords = useMemo(() => records.data?.items ?? [], [records.data]);
  const filteredRecords = useMemo(() => {
    const q = recordSearch.trim().toLowerCase();
    if (!q) return allRecords.slice(0, 5);
    return allRecords.filter((r) => [r.type, r.source, JSON.stringify(r.fhir_resource)].join(" ").toLowerCase().includes(q)).slice(0, 8);
  }, [allRecords, recordSearch]);

  useEffect(() => {
    startTransition(() => setNowMs(Date.now()));
  }, []);

  const now = nowMs === null ? null : new Date(nowMs);
  const upcomingAppointments = now
    ? (appts.data?.items ?? []).filter((a) => a.status === "booked" && new Date(a.slot) >= now).sort((a,b)=>a.slot.localeCompare(b.slot))
    : [];
  const nextAppointment = upcomingAppointments[0];
  const activePrescriptions = (prescriptions.data?.items ?? []).filter((p) => p.status === "active" || p.status === "partly_dispensed");
  const pendingConsents = (consents.data?.items ?? []).filter((c) => c.status === "pending").length;
  const todayStr = now?.toISOString().slice(0, 10) ?? "";
  const checkInSaved = Boolean(todayStr) && (checkins.data?.recent_checkins ?? []).some((c) => c.date === todayStr);
  const loading = me.isLoading || records.isLoading || appts.isLoading;

  return (
    <div className={styles.dashboard}>
      {mobileNavigationOpen ? <button aria-label="Close navigation" className={styles.mobileOverlay} onClick={() => setMobileNavigationOpen(false)} type="button" /> : null}
      <DashboardSidebar activeHref="/patient/dashboard" brandHref="/patient/dashboard" groups={patientNavigationGroups} isOpen={mobileNavigationOpen} onNavigate={() => setMobileNavigationOpen(false)} sidebarId="patient-sidebar" workspace="Patient" />
      <div className={styles.dashboardMain}>
        <header className={styles.topbar}>
          <div className={styles.topbarTitle}>
            <button aria-controls="patient-sidebar" aria-expanded={mobileNavigationOpen} aria-label={mobileNavigationOpen ? "Close menu" : "Open menu"} className={styles.mobileMenuButton} onClick={() => setMobileNavigationOpen((o) => !o)} type="button"><DashboardIcon name={mobileNavigationOpen ? "close" : "menu"} /></button>
            <div><p className={styles.topbarEyebrow}>Patient workspace</p><h1>Overview</h1></div>
          </div>
          <div className={styles.topbarActions}>
            <label className={styles.searchBox}><DashboardIcon name="search" /><input aria-label="Search health records" onChange={(e) => setRecordSearch(e.target.value)} placeholder="Search records" type="search" value={recordSearch} /></label>
            <Link aria-label="Open profile" className={styles.profileButton} href="/patient/profile"><span aria-hidden="true" className={styles.profileAvatar}>{name.slice(0,2).toUpperCase()}</span><span className={styles.profileName}>{name}</span><DashboardIcon className={styles.profileChevron} name="chevron" /></Link>
          </div>
        </header>

        <main className={styles.content}>
          <div className={styles.demoNotice} role="note"><DashboardIcon name="shield" /><span><strong>Live workspace</strong><span>Data is loaded from the HealthBridge backend API.</span></span></div>
          {loading ? <p className={featureStyles.storageNotice} role="status">Loading your data...</p> : null}

          <section aria-labelledby="welcome-title" className={styles.welcome}>
            <div>
              <p className={styles.welcomeEyebrow}>{now ? now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "Today"}</p>
              <h2 id="welcome-title">Welcome back, <span>{firstName}.</span></h2>
              <p>Here&apos;s a simple overview of your health and wellbeing.</p>
            </div>
            <Link className={styles.primaryButton} href="/patient/records"><DashboardIcon name="records" />View health records<DashboardIcon className={styles.buttonArrow} name="arrow" /></Link>
          </section>

          <section aria-label="Health overview" className={styles.statsGrid}>
            <StatCard accent="teal" detail="From FHIR records" icon="records" label="Health records" value={String(allRecords.length)} />
            <StatCard accent="blue" detail={nextAppointment ? `Next: ${getAppointmentDateParts(nextAppointment.slot).full}` : "No upcoming visit"} icon="appointments" label="Appointments" value={`${upcomingAppointments.length} upcoming`} />
            <StatCard accent="green" detail="Active prescriptions" icon="prescriptions" label="Prescriptions" value={String(activePrescriptions.length)} />
            <StatCard accent="sand" detail={pendingConsents > 0 ? `${pendingConsents} pending request(s)` : "A moment for yourself"} icon="wellness" label="Wellness / Consents" value={checkInSaved ? "Checked in" : "Due today"} />
          </section>

          <div className={styles.dashboardGrid}>
            <div className={styles.primaryColumn}>
              <section aria-labelledby="appointment-title" className={styles.panel}>
                <CardHeading action={<Link className={styles.subtleLink} href="/patient/appointments">All appointments<DashboardIcon name="chevron" /></Link>} eyebrow="Your care" headingId="appointment-title" title="Upcoming appointment" />
                {nextAppointment ? (
                  <div className={styles.appointmentCard}>
                    <div className={styles.appointmentDate}><span>{getAppointmentDateParts(nextAppointment.slot).month}</span><strong>{getAppointmentDateParts(nextAppointment.slot).day}</strong><span>{getAppointmentDateParts(nextAppointment.slot).weekday}</span></div>
                    <div className={styles.appointmentDetails}>
                      <span className={styles.statusPill}><span />{nextAppointment.status}</span>
                      <h2>Appointment</h2>
                      <p>{nextAppointment.appointment_type === "online" ? "Online consultation" : "In-person visit"}</p>
                      <div className={styles.appointmentMeta}><span><DashboardIcon name="clock" />{new Date(nextAppointment.slot).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span><span>Doctor ID: {nextAppointment.doctor_id.slice(0,8)}…</span></div>
                    </div>
                    <Link aria-label="View appointment details" className={styles.roundAction} href="/patient/appointments"><DashboardIcon name="arrow" /></Link>
                  </div>
                ) : <div className={styles.noResults}><span>No upcoming appointments.</span><Link href="/patient/appointments">Book a visit</Link></div>}
              </section>

              <section aria-labelledby="records-title" className={styles.panel}>
                <CardHeading action={<Link className={styles.subtleLink} href="/patient/records">View all records<DashboardIcon name="chevron" /></Link>} eyebrow="Your information" headingId="records-title" title="Recent health records" />
                <div className={styles.recordList}>
                  <div className={styles.recordHeader} aria-hidden="true"><span>Record</span><span>Date</span><span>Source</span><span /></div>
                  {filteredRecords.length ? filteredRecords.map((record, idx) => {
                    const title = (record.fhir_resource?.code as { text?: string } | undefined)?.text || (typeof record.fhir_resource?.description === "string" ? record.fhir_resource.description : record.type);
                    return (
                      <div className={styles.recordRow} key={record.id ?? idx}>
                        <div className={styles.recordName}><span className={styles.recordTypeIcon}><DashboardIcon name="records" /></span><span><strong>{title}</strong><small>{record.type}</small></span></div>
                        <span className={styles.recordDate}>{record.created_at?.slice(0,10) ?? "—"}</span>
                        <span className={styles.recordProvider}>{record.source}</span>
                        <Link aria-label={`View ${title}`} className={styles.recordAction} href="/patient/records"><DashboardIcon name="chevron" /></Link>
                      </div>
                    );
                  }) : <div className={styles.noResults} role="status"><span>{records.isLoading ? "Loading records..." : "No records found."}</span>{recordSearch ? <button onClick={() => setRecordSearch("")} type="button">Clear search</button> : null}</div>}
                </div>
                <span className={styles.sampleFootnote}>Records are fetched from the backend.</span>
              </section>
            </div>

            <div className={styles.secondaryColumn}>
              <section aria-labelledby="wellness-title" className={`${styles.panel} ${styles.wellnessPanel}`}>
                <CardHeading eyebrow="A daily pause" headingId="wellness-title" title="Wellness check-in" />
                <p className={styles.panelDescription}>How are you feeling today? Your check-in is saved to the server.</p>
                <PatientWellnessForm />
              </section>

              <section aria-labelledby="prescriptions-title" className={styles.panel}>
                <CardHeading action={<Link aria-label="View all prescriptions" className={styles.iconTextLink} href="/patient/prescriptions">See all</Link>} eyebrow="Medication overview" headingId="prescriptions-title" title="Recent prescriptions" />
                <div className={styles.prescriptionList}>
                  {(prescriptions.data?.items ?? []).slice(0, 4).map((p) => (
                    <div className={styles.prescriptionRow} key={p.id}>
                      <span className={styles.prescriptionIcon}><DashboardIcon name="prescriptions" /></span>
                      <span className={styles.prescriptionDetails}><strong>{p.items[0]?.drug_code ?? "Prescription"}</strong><small>Valid to {p.valid_to.slice(0,10)}</small></span>
                      <span className={`${styles.prescriptionStatus} ${p.status === "active" ? styles.statusActive : styles.statusReview}`}>{p.status}</span>
                    </div>
                  ))}
                  {!prescriptions.isLoading && (prescriptions.data?.items?.length ?? 0) === 0 ? <div className={styles.noResults}><span>No prescriptions yet.</span></div> : null}
                </div>
                <Link className={styles.panelFooterLink} href="/patient/prescriptions">View prescription details<DashboardIcon name="arrow" /></Link>
              </section>
            </div>
          </div>

          <footer className={styles.dashboardFooter}>
            <span><DashboardIcon name="shield" />Live data from backend API.</span>
            <Link href="/patient/settings">Dashboard settings</Link>
          </footer>
        </main>
      </div>
    </div>
  );
}
