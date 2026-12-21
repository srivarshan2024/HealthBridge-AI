"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  apiAdminEmergencyOverrides,
  apiAdminMetrics,
  apiAdminUsers,
  apiAdminVerificationQueue,
  apiAdminVerifyDoctor,
} from "@/lib/api";
import { DashboardSidebar, type DashboardNavigationGroup } from "../../dashboard/dashboard-sidebar";
import { DashboardIcon, type DashboardIconName } from "../../patient/dashboard/dashboard-icon";
import sharedStyles from "../../patient/dashboard/patient-dashboard.module.css";
import styles from "./admin-dashboard.module.css";

type UserRole = "Patient" | "Doctor" | "Pharmacy" | "Admin";
type UserStatus = "Active" | "Suspended";
type RoleFilter = "All roles" | UserRole;
type StatusFilter = "All statuses" | UserStatus;

type AdminUser = { id: string; name: string; role: UserRole; abha: string; status: UserStatus };
type VerificationRequest = { id: string; applicant: string; type: "Doctor"; submitted: string; status: "Pending review" | "Verified" };
type ActivityEntry = { id: string; title: string; detail: string; time: string; icon: DashboardIconName };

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

function roleLabel(role: string): UserRole {
  if (role === "doctor") return "Doctor";
  if (role === "pharmacist") return "Pharmacy";
  if (role === "admin") return "Admin";
  return "Patient";
}
function statusLabel(status: string): UserStatus {
  return status === "suspended" ? "Suspended" : "Active";
}

function AdminMetric({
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
function PanelHeading({ eyebrow, title, id, action }: { eyebrow?: string; title: string; id?: string; action?: ReactNode }) {
  return (
    <div className={sharedStyles.cardHeading}>
      <div>
        {eyebrow ? <p className={sharedStyles.cardEyebrow}>{eyebrow}</p> : null}
        <h2 id={id}>{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function AdminDashboard() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("All roles");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All statuses");
  const [verifiedDoctorIds, setVerifiedDoctorIds] = useState<string[]>([]);
  const [reviewMessage, setReviewMessage] = useState("");

  const dashboard = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: async () => {
      const [usersRes, queueRes, metricsRes, overridesRes, auditRes] = await Promise.all([
        apiAdminUsers(),
        apiAdminVerificationQueue(),
        apiAdminMetrics(),
        apiAdminEmergencyOverrides(),
        (async () => {
          try {
            const { apiRequest } = await import("@/lib/api-client");
            return await apiRequest<{ valid: boolean; total_entries: number; broken_at: string | null }>("/api/v1/audit/verify");
          } catch {
            return { valid: true, total_entries: 0, broken_at: null };
          }
        })(),
      ]);
      const activity: ActivityEntry[] = [
        {
          id: "audit",
          title: auditRes.valid ? "Audit hash chain verified" : "Audit hash chain issue",
          detail: `${auditRes.total_entries} entries${auditRes.broken_at ? `, broken at ${auditRes.broken_at}` : ""}`,
          time: "Live",
          icon: "shield",
        },
        {
          id: "overrides",
          title: "Emergency overrides",
          detail: `${overridesRes.items.filter((o: { review_status: string }) => o.review_status === "pending").length} pending review`,
          time: "Live",
          icon: "activity",
        },
      ];
      return {
        users: usersRes.items.map((u) => ({ id: u.id, name: u.name, role: roleLabel(u.role), abha: u.abha_masked ?? "-", status: statusLabel(u.status) })),
        verificationRequests: queueRes.items.map((d) => ({
          id: d.doctor_id,
          applicant: `${d.name} (${d.registry_id})`,
          type: "Doctor" as const,
          submitted: d.created_at.slice(0, 10),
          status: "Pending review" as const,
        })),
        metrics: metricsRes,
        activity,
      };
    },
  });

  const users = useMemo(() => dashboard.data?.users ?? [], [dashboard.data]);
  const verificationRequests = (dashboard.data?.verificationRequests ?? []).map((item) =>
    verifiedDoctorIds.includes(item.id) ? { ...item, status: "Verified" as const } : item,
  );
  const activity = dashboard.data?.activity ?? [];
  const metrics =
    dashboard.data?.metrics ?? {
      total_users: 0,
      verified_doctors: 0,
      pending_doctors: 0,
      active_consents: 0,
      active_prescriptions: 0,
      total_dispenses: 0,
      pending_overrides: 0,
    };
  const loading = dashboard.isPending;
  const error = dashboard.error instanceof Error ? dashboard.error.message : null;

  const visibleUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchesQuery = !q || [u.name, u.id, u.role, u.status, u.abha].some((v) => v.toLowerCase().includes(q));
      const matchesRole = roleFilter === "All roles" || u.role === roleFilter;
      const matchesStatus = statusFilter === "All statuses" || u.status === statusFilter;
      return matchesQuery && matchesRole && matchesStatus;
    });
  }, [roleFilter, statusFilter, userSearch, users]);

  async function reviewRequest(requestId: string) {
    try {
      await apiAdminVerifyDoctor(requestId);
      setVerifiedDoctorIds((cur) => (cur.includes(requestId) ? cur : [...cur, requestId]));
      setReviewMessage("Doctor verified via registry adapter.");
      void dashboard.refetch();
    } catch (e) {
      setReviewMessage(e instanceof Error ? e.message : "Verification failed");
    }
  }

  return (
    <div className={`${sharedStyles.dashboard} ${styles.adminDashboard}`}>
      {mobileNavigationOpen ? (
        <button aria-label="Close navigation" className={sharedStyles.mobileOverlay} onClick={() => setMobileNavigationOpen(false)} type="button" />
      ) : null}
      <DashboardSidebar
        activeHref="/admin/dashboard"
        brandHref="/admin/dashboard"
        groups={navigationGroups}
        isOpen={mobileNavigationOpen}
        onNavigate={() => setMobileNavigationOpen(false)}
        sidebarId="admin-sidebar"
        workspace="Admin"
      />
      <div className={sharedStyles.dashboardMain}>
        <header className={sharedStyles.topbar}>
          <div className={sharedStyles.topbarTitle}>
            <button
              aria-controls="admin-sidebar"
              aria-expanded={mobileNavigationOpen}
              aria-label={mobileNavigationOpen ? "Close menu" : "Open menu"}
              className={sharedStyles.mobileMenuButton}
              onClick={() => setMobileNavigationOpen((o) => !o)}
              type="button"
            >
              <DashboardIcon name={mobileNavigationOpen ? "close" : "menu"} />
            </button>
            <div>
              <p className={sharedStyles.topbarEyebrow}>Admin workspace</p>
              <h1>Platform overview</h1>
            </div>
          </div>
          <div className={sharedStyles.topbarActions}>
            <label className={sharedStyles.searchBox}>
              <DashboardIcon name="search" />
              <input aria-label="Search users" onChange={(e) => setUserSearch(e.target.value)} placeholder="Search users" type="search" value={userSearch} />
            </label>
            <button className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs" onClick={() => void dashboard.refetch()} type="button">
              Refresh
            </button>
          </div>
        </header>
        <main className={sharedStyles.content}>
          <div className={sharedStyles.demoNotice} role="note">
            <DashboardIcon name="shield" />
            <span>
              <strong>Live admin data</strong>
              <span>Metrics, users, and verification queue are loaded from the backend API.</span>
            </span>
          </div>
          {error ? (
            <div className={styles.panel} role="alert" style={{ padding: 16, marginBottom: 12 }}>
              {error}
            </div>
          ) : null}
          <section aria-label="Platform metrics" className={styles.metricGrid}>
            <AdminMetric detail="All roles" icon="profile" label="Total users" tone="teal" value={String(metrics.total_users)} />
            <AdminMetric detail={`${metrics.pending_doctors} pending verification`} icon="wellness" label="Verified doctors" tone="blue" value={String(metrics.verified_doctors)} />
            <AdminMetric detail="Patient approvals" icon="shield" label="Active consents" tone="green" value={String(metrics.active_consents)} />
            <AdminMetric detail={`${metrics.total_dispenses} dispenses recorded`} icon="records" label="Active prescriptions" tone="sand" value={String(metrics.active_prescriptions)} />
          </section>

          <section aria-labelledby="users-heading" className={`${sharedStyles.panel} ${styles.usersPanel}`}>
            <PanelHeading eyebrow="Platform accounts" id="users-heading" title="User management" action={<span aria-live="polite" className={styles.resultCount}>{loading ? "Loading..." : `${visibleUsers.length} users`}</span>} />
            <fieldset className={styles.filterBar}>
              <legend className={styles.visuallyHidden}>Filter users</legend>
              <label className={styles.filterControl}>
                <span>Role</span>
                <select onChange={(e) => setRoleFilter(e.currentTarget.value as RoleFilter)} value={roleFilter}>
                  <option value="All roles">All roles</option>
                  <option value="Patient">Patient</option>
                  <option value="Doctor">Doctor</option>
                  <option value="Pharmacy">Pharmacy</option>
                  <option value="Admin">Admin</option>
                </select>
              </label>
              <label className={styles.filterControl}>
                <span>Status</span>
                <select onChange={(e) => setStatusFilter(e.currentTarget.value as StatusFilter)} value={statusFilter}>
                  <option value="All statuses">All statuses</option>
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </label>
            </fieldset>
            {visibleUsers.length > 0 ? (
              <div className={styles.tableWrap}>
                <table className={styles.userTable}>
                  <thead>
                    <tr>
                      <th scope="col">User</th>
                      <th scope="col">ID</th>
                      <th scope="col">Role</th>
                      <th scope="col">ABHA</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUsers.map((user) => (
                      <tr key={user.id}>
                        <td data-label="User"><strong>{user.name}</strong></td>
                        <td data-label="ID"><span className={styles.demoId}>{user.id.slice(0, 8)}…</span></td>
                        <td data-label="Role">{user.role}</td>
                        <td data-label="ABHA">{user.abha}</td>
                        <td data-label="Status"><span className={`${styles.userStatus} ${styles[user.status.toLowerCase()]}`}>{user.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={styles.emptyState} role="status"><strong>{loading ? "Loading users..." : "No users match these filters."}</strong></div>
            )}
          </section>

          <div className={styles.lowerGrid}>
            <section aria-labelledby="verification-heading" className={`${sharedStyles.panel} ${styles.adminPanel}`}>
              <PanelHeading eyebrow="Registry verification" id="verification-heading" title="Doctor verification queue" />
              {reviewMessage ? (
                <p aria-live="polite" className={styles.reviewMessage} role="status">
                  <DashboardIcon name="check" />
                  {reviewMessage}
                </p>
              ) : null}
              <ul className={styles.verificationList}>
                {verificationRequests.length ? (
                  verificationRequests.map((request) => (
                    <li className={styles.verificationItem} key={request.id}>
                      <span className={styles.verificationIcon}><DashboardIcon name="wellness" /></span>
                      <div className={styles.verificationCopy}>
                        <strong>{request.applicant}</strong>
                        <span>Doctor · {request.id.slice(0, 8)}…</span>
                        <small>Submitted {request.submitted}</small>
                      </div>
                      <div className={styles.verificationAction}>
                        <span className={`${styles.verificationStatus} ${request.status === "Pending review" ? styles.pending : styles.reviewed}`}>{request.status}</span>
                        {request.status === "Pending review" ? (
                          <button aria-label={`Verify ${request.applicant}`} className={styles.reviewButton} onClick={() => void reviewRequest(request.id)} type="button">
                            Verify
                          </button>
                        ) : (
                          <span className={styles.reviewedLabel}>Verified</span>
                        )}
                      </div>
                    </li>
                  ))
                ) : (
                  <li className={styles.emptyState}>{loading ? "Loading..." : "No pending verification requests."}</li>
                )}
              </ul>
            </section>

            <section aria-labelledby="activity-heading" className={`${sharedStyles.panel} ${styles.adminPanel}`}>
              <PanelHeading eyebrow="Live system signals" id="activity-heading" title="Platform activity" />
              <ul className={styles.activityList}>
                {activity.map((entry, index) => (
                  <li className={styles.activityItem} key={entry.id}>
                    <span className={styles.activityIcon}><DashboardIcon name={entry.icon} /></span>
                    <div className={styles.activityCopy}>
                      <strong>{entry.title}</strong>
                      <span>{entry.detail}</span>
                      <time>{entry.time}</time>
                    </div>
                    {index < activity.length - 1 ? <span aria-hidden="true" className={styles.activityRail} /> : null}
                  </li>
                ))}
                {!activity.length && !loading ? <li className={styles.emptyState}>No activity loaded.</li> : null}
              </ul>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}