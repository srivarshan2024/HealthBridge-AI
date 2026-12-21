"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  apiAdminCreateDoctor,
  apiAdminCreatePharmacist,
  apiAdminCreatePharmacy,
  apiAdminHospitals,
  apiAdminPharmacies,
} from "@/lib/api";
import { DashboardSidebar, type DashboardNavigationGroup } from "@/components/dashboard/dashboard-sidebar";
import { DashboardIcon } from "@/components/patient/dashboard/dashboard-icon";
import sharedStyles from "@/components/patient/dashboard/patient-dashboard.module.css";
import panelStyles from "@/components/admin/dashboard/admin-dashboard.module.css";

const navigationGroups: DashboardNavigationGroup[] = [
  {
    label: "Platform",
    links: [
      { label: "Overview", href: "/admin/dashboard", icon: "overview" },
      { label: "Users", href: "/admin/users", icon: "profile" },
      { label: "Doctors", href: "/admin/doctors", icon: "wellness" },
      { label: "Pharmacies", href: "/admin/pharmacies", icon: "records" },
      { label: "Verification", href: "/admin/verification", icon: "shield" },
      { label: "Activity Logs", href: "/admin/activity-logs", icon: "activity" },
    ],
  },
  { label: "Account", links: [{ label: "Settings", href: "/admin/settings", icon: "settings" }] },
];

function SectionShell({
  section,
  title,
  children,
}: {
  section: string;
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`${sharedStyles.dashboard} ${panelStyles.adminDashboard}`}>
      {open ? <button aria-label="Close navigation" className={sharedStyles.mobileOverlay} onClick={() => setOpen(false)} type="button" /> : null}
      <DashboardSidebar activeHref={`/admin/${section}`} brandHref="/admin/dashboard" groups={navigationGroups} isOpen={open} onNavigate={() => setOpen(false)} sidebarId="admin-section-sidebar" workspace="Admin" />
      <div className={sharedStyles.dashboardMain}>
        <header className={sharedStyles.topbar}>
          <div className={sharedStyles.topbarTitle}>
            <button aria-controls="admin-section-sidebar" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} className={sharedStyles.mobileMenuButton} onClick={() => setOpen((v) => !v)} type="button"><DashboardIcon name={open ? "close" : "menu"} /></button>
            <div><p className={sharedStyles.topbarEyebrow}>Admin workspace</p><h1>{title}</h1></div>
          </div>
          <div className={sharedStyles.topbarActions}>
            <Link className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs" href="/admin/dashboard">Overview</Link>
          </div>
        </header>
        <main className={sharedStyles.content}>{children}</main>
      </div>
    </div>
  );
}

function AdminSectionContent() {
  const params = useParams<{ section: string }>();
  const section = params?.section ?? "";

  const hospitalsQ = useQuery({ queryKey: ["admin-hospitals"], queryFn: apiAdminHospitals, enabled: section === "doctors" });
  const pharmaciesQ = useQuery({ queryKey: ["admin-pharmacies"], queryFn: apiAdminPharmacies, enabled: section === "pharmacies" || section === "doctors" });

  const [phName, setPhName] = useState("");
  const [phLicense, setPhLicense] = useState("");
  const [phCity, setPhCity] = useState("");
  const [phMsg, setPhMsg] = useState("");

  const [docName, setDocName] = useState("");
  const [docEmail, setDocEmail] = useState("");
  const [docPass, setDocPass] = useState("");
  const [docReg, setDocReg] = useState("");
  const [docSpec, setDocSpec] = useState("");
  const [docHosp, setDocHosp] = useState("");
  const [docMsg, setDocMsg] = useState("");

  const [paName, setPaName] = useState("");
  const [paEmail, setPaEmail] = useState("");
  const [paPass, setPaPass] = useState("");
  const [paPharm, setPaPharm] = useState("");
  const [paMsg, setPaMsg] = useState("");

  const hospitals = hospitalsQ.data?.items ?? [];
  const pharmacies = useMemo(() => pharmaciesQ.data?.items ?? [], [pharmaciesQ.data]);

  if (section === "pharmacies") {
    return (
      <SectionShell section={section} title="Pharmacies">
        <div className={`${sharedStyles.panel} ${panelStyles.adminPanel}`} style={{ padding: 16 }}>
          <h2 style={{ marginTop: 0 }}>Create pharmacy workspace</h2>
          <div style={{ display: "grid", gap: 8, maxWidth: 520 }}>
            <input className="rounded border p-2 text-sm" placeholder="Name" value={phName} onChange={(e) => setPhName(e.target.value)} />
            <input className="rounded border p-2 text-sm" placeholder="License number" value={phLicense} onChange={(e) => setPhLicense(e.target.value)} />
            <input className="rounded border p-2 text-sm" placeholder="City" value={phCity} onChange={(e) => setPhCity(e.target.value)} />
            <button
              className="rounded bg-emerald-700 px-3 py-2 text-sm text-white"
              onClick={async () => {
                setPhMsg("");
                try {
                  await apiAdminCreatePharmacy({ name: phName, license_number: phLicense, city: phCity });
                  setPhMsg("Pharmacy created.");
                  setPhName(""); setPhLicense(""); setPhCity("");
                  void pharmaciesQ.refetch();
                } catch (e) {
                  setPhMsg(e instanceof Error ? e.message : "Failed");
                }
              }}
              type="button"
            >Create pharmacy</button>
            {phMsg ? <p className="text-sm">{phMsg}</p> : null}
          </div>
          <hr style={{ margin: "16px 0" }} />
          <h3>Existing pharmacies</h3>
          <ul>{pharmacies.map((p) => <li key={p.id}>{p.name} — {p.license_number} ({p.city})</li>)}</ul>
          {!pharmacies.length && !pharmaciesQ.isPending ? <p>No pharmacies yet.</p> : null}
        </div>
      </SectionShell>
    );
  }

  if (section === "doctors") {
    return (
      <SectionShell section={section} title="Doctors">
        <div className={`${sharedStyles.panel} ${panelStyles.adminPanel}`} style={{ padding: 16, marginBottom: 16 }}>
          <h2 style={{ marginTop: 0 }}>Create doctor account</h2>
          <p className="text-sm text-slate-600">Doctor login: email + password (TOTP optional for admin-created accounts in this build).</p>
          <div style={{ display: "grid", gap: 8, maxWidth: 520 }}>
            <input className="rounded border p-2 text-sm" placeholder="Full name" value={docName} onChange={(e) => setDocName(e.target.value)} />
            <input className="rounded border p-2 text-sm" placeholder="Email" value={docEmail} onChange={(e) => setDocEmail(e.target.value)} />
            <input className="rounded border p-2 text-sm" placeholder="Password (min 8 chars)" type="password" value={docPass} onChange={(e) => setDocPass(e.target.value)} />
            <input className="rounded border p-2 text-sm" placeholder="Registry ID (e.g. MCI-12345)" value={docReg} onChange={(e) => setDocReg(e.target.value)} />
            <input className="rounded border p-2 text-sm" placeholder="Specialty" value={docSpec} onChange={(e) => setDocSpec(e.target.value)} />
            <select className="rounded border p-2 text-sm" value={docHosp} onChange={(e) => setDocHosp(e.target.value)}>
              <option value="">Select hospital</option>
              {hospitals.map((h) => <option key={h.id} value={h.id}>{h.name} ({h.code})</option>)}
            </select>
            <button
              className="rounded bg-emerald-700 px-3 py-2 text-sm text-white"
              onClick={async () => {
                setDocMsg("");
                try {
                  if (!docHosp) throw new Error("Select a hospital");
                  await apiAdminCreateDoctor({ name: docName, email: docEmail, password: docPass, registry_id: docReg, hospital_id: docHosp, specialty: docSpec, verified: false });
                  setDocMsg("Doctor created. They can log in with email/password.");
                  setDocName(""); setDocEmail(""); setDocPass(""); setDocReg(""); setDocSpec("");
                } catch (e) {
                  setDocMsg(e instanceof Error ? e.message : "Failed");
                }
              }}
              type="button"
            >Create doctor</button>
            {docMsg ? <p className="text-sm">{docMsg}</p> : null}
          </div>
        </div>
        <div className={`${sharedStyles.panel} ${panelStyles.adminPanel}`} style={{ padding: 16 }}>
          <h2 style={{ marginTop: 0 }}>Create pharmacist account</h2>
          <div style={{ display: "grid", gap: 8, maxWidth: 520 }}>
            <input className="rounded border p-2 text-sm" placeholder="Full name" value={paName} onChange={(e) => setPaName(e.target.value)} />
            <input className="rounded border p-2 text-sm" placeholder="Email" value={paEmail} onChange={(e) => setPaEmail(e.target.value)} />
            <input className="rounded border p-2 text-sm" placeholder="Password (min 8 chars)" type="password" value={paPass} onChange={(e) => setPaPass(e.target.value)} />
            <select className="rounded border p-2 text-sm" value={paPharm} onChange={(e) => setPaPharm(e.target.value)}>
              <option value="">Select pharmacy</option>
              {pharmacies.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button
              className="rounded bg-emerald-700 px-3 py-2 text-sm text-white"
              onClick={async () => {
                setPaMsg("");
                try {
                  if (!paPharm) throw new Error("Select a pharmacy");
                  await apiAdminCreatePharmacist({ name: paName, email: paEmail, password: paPass, pharmacy_id: paPharm });
                  setPaMsg("Pharmacist created. They can log in with email/password.");
                  setPaName(""); setPaEmail(""); setPaPass("");
                } catch (e) {
                  setPaMsg(e instanceof Error ? e.message : "Failed");
                }
              }}
              type="button"
            >Create pharmacist</button>
            {paMsg ? <p className="text-sm">{paMsg}</p> : null}
          </div>
        </div>
      </SectionShell>
    );
  }

  const labels: Record<string, string> = {
    users: "Users",
    verification: "Verification",
    "activity-logs": "Activity logs",
    settings: "Settings",
  };
  return (
    <SectionShell section={section} title={labels[section] ?? "Admin"}>
      <div className={`${sharedStyles.panel} ${panelStyles.adminPanel}`} style={{ padding: 16 }}>
        <p>This section is available from the sidebar. Use <Link href="/admin/dashboard">Overview</Link> for live metrics, user list, and verification actions.</p>
      </div>
    </SectionShell>
  );
}

export default function AdminSectionPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <AdminSectionContent />
    </Suspense>
  );
}
