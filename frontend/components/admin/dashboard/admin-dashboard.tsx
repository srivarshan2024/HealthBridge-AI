"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { apiRequest } from "@/lib/api-client";
import { getPortalToken } from "@/lib/backend-sync";
import {
  DashboardSidebar,
  type DashboardNavigationGroup,
} from "../../dashboard/dashboard-sidebar";
import {
  DashboardIcon,
  type DashboardIconName,
} from "../../patient/dashboard/dashboard-icon";
import sharedStyles from "../../patient/dashboard/patient-dashboard.module.css";
import styles from "./admin-dashboard.module.css";

type UserRole = "Patient" | "Doctor" | "Pharmacy" | "Admin";
type UserStatus = "Active" | "Pending" | "Suspended";
type RoleFilter = "All roles" | UserRole;
type StatusFilter = "All statuses" | UserStatus;
type VerificationType = "Doctor" | "Pharmacy";
type VerificationStatus = "Pending review" | "Reviewed (demo)";

type DemoUser = {
  id: string;
  name: string;
  role: UserRole;
  registered: string;
  status: UserStatus;
};

type VerificationRequest = {
  id: string;
  applicant: string;
  type: VerificationType;
  submitted: string;
  status: VerificationStatus;
};

type ActivityEntry = {
  id: string;
  title: string;
  detail: string;
  time: string;
  icon: DashboardIconName;
};

const navigationGroups: DashboardNavigationGroup[] = [
  {
    label: "Platform",
    links: [
      { label: "Overview", href: "/admin/dashboard", icon: "overview" },
      { label: "Users", href: "/admin/users", icon: "profile" },
      { label: "Doctors", href: "/admin/doctors", icon: "wellness" },
      { label: "Pharmacies", href: "/admin/pharmacies", icon: "records" },
      { label: "Verification", href: "/admin/verification", icon: "shield" },
      {
        label: "Activity Logs",
        href: "/admin/activity-logs",
        icon: "activity",
      },
    ],
  },
  {
    label: "Account",
    links: [{ label: "Settings", href: "/admin/settings", icon: "settings" }],
  },
];

const demoUsers: DemoUser[] = [
  {
    id: "DEMO-USR-101",
    name: "Avery Example",
    role: "Patient",
    registered: "Dec 08, 2026",
    status: "Active",
  },
  {
    id: "DEMO-USR-102",
    name: "Jordan Sample",
    role: "Patient",
    registered: "Nov 03, 2026",
    status: "Active",
  },
  {
    id: "DEMO-USR-103",
    name: "Casey Placeholder",
    role: "Patient",
    registered: "Dec 07, 2026",
    status: "Pending",
  },
  {
    id: "DEMO-USR-201",
    name: "Dr. Morgan Reed",
    role: "Doctor",
    registered: "Sep 18, 2026",
    status: "Active",
  },
  {
    id: "DEMO-USR-202",
    name: "Dr. Riley Demo",
    role: "Doctor",
    registered: "Dec 04, 2026",
    status: "Pending",
  },
  {
    id: "DEMO-USR-301",
    name: "Harbor Sample Pharmacy",
    role: "Pharmacy",
    registered: "Aug 21, 2026",
    status: "Active",
  },
  {
    id: "DEMO-USR-302",
    name: "Northwind Demo Pharmacy",
    role: "Pharmacy",
    registered: "Dec 06, 2026",
    status: "Pending",
  },
  {
    id: "DEMO-USR-901",
    name: "Platform Admin Demo",
    role: "Admin",
    registered: "Jan 12, 2026",
    status: "Active",
  },
  {
    id: "DEMO-USR-303",
    name: "Westfield Demo Pharmacy",
    role: "Pharmacy",
    registered: "Oct 16, 2026",
    status: "Suspended",
  },
];

const initialVerificationRequests: VerificationRequest[] = [
  {
    id: "DEMO-VER-401",
    applicant: "Dr. Morgan Reed",
    type: "Doctor",
    submitted: "Dec 08, 2026",
    status: "Pending review",
  },
  {
    id: "DEMO-VER-402",
    applicant: "Dr. Riley Demo",
    type: "Doctor",
    submitted: "Dec 07, 2026",
    status: "Pending review",
  },
  {
    id: "DEMO-VER-403",
    applicant: "Northwind Demo Pharmacy",
    type: "Pharmacy",
    submitted: "Dec 06, 2026",
    status: "Pending review",
  },
  {
    id: "DEMO-VER-404",
    applicant: "Harbor Sample Pharmacy",
    type: "Pharmacy",
    submitted: "Dec 05, 2026",
    status: "Reviewed (demo)",
  },
];

const initialActivity: ActivityEntry[] = [
  {
    id: "DEMO-ACT-501",
    title: "Sample account registered",
    detail: "Avery Example · Fictional patient account",
    time: "Today · 10:12 AM",
    icon: "profile",
  },
  {
    id: "DEMO-ACT-502",
    title: "Demo verification request submitted",
    detail: "Northwind Demo Pharmacy · Sample request",
    time: "Today · 9:48 AM",
    icon: "shield",
  },
  {
    id: "DEMO-ACT-503",
    title: "Sample profile updated",
    detail: "Dr. Morgan Reed · Fictional profile",
    time: "Yesterday · 4:26 PM",
    icon: "activity",
  },
];

const roles: UserRole[] = ["Patient", "Doctor", "Pharmacy", "Admin"];
const statuses: UserStatus[] = ["Active", "Pending", "Suspended"];

function isRoleFilter(value: string): value is RoleFilter {
  return value === "All roles" || roles.some((role) => role === value);
}

function isStatusFilter(value: string): value is StatusFilter {
  return value === "All statuses" || statuses.some((status) => status === value);
}

const subscribeToDate = () => () => {};
const getTodayLabel = () =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
const getServerTodayLabel = () => "Today";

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

export function AdminDashboard() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("All roles");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("All statuses");
  const [users, setUsers] = useState<DemoUser[]>(demoUsers);
  const [selectedUser, setSelectedUser] = useState<DemoUser | null>(null);
  const [verificationRequests, setVerificationRequests] = useState(
    initialVerificationRequests,
  );
  const [activity, setActivity] = useState(initialActivity);
  const [reviewMessage, setReviewMessage] = useState("");
  const todayLabel = useSyncExternalStore(
    subscribeToDate,
    getTodayLabel,
    getServerTodayLabel,
  );

  useEffect(() => {
    let active = true;
    async function loadAdminData() {
      try {
        const token = await getPortalToken("admin");
        const [usersRes, queueRes, auditRes] = await Promise.all([
          apiRequest<{
            items: Array<{ id: string; role: string; name: string; status: string }>;
          }>("/api/v1/admin/users", { token }),
          apiRequest<{
            items: Array<{
              doctor_id: string;
              name: string;
              registry_id: string;
              specialty: string;
              created_at: string;
            }>;
          }>("/api/v1/admin/verification-queue", { token }),
          apiRequest<{ valid: boolean; total_entries: number }>("/api/v1/audit/verify", {
            token,
          }),
        ]);
        if (!active) return;
        if (usersRes.items.length) {
          setUsers(
            usersRes.items.map((u) => ({
              id: u.id,
              name: u.name,
              role:
                u.role === "doctor"
                  ? "Doctor"
                  : u.role === "pharmacist"
                    ? "Pharmacy"
                    : u.role === "admin"
                      ? "Admin"
                      : "Patient",
              registered: "Seeded",
              status: u.status === "suspended" ? "Suspended" : "Active",
            })),
          );
        }
        if (queueRes.items.length) {
          setVerificationRequests(
            queueRes.items.map((d) => ({
              id: d.doctor_id,
              applicant: `${d.name} (${d.registry_id})`,
              type: "Doctor",
              submitted: d.created_at.slice(0, 10),
              status: "Pending review",
            })),
          );
        }
        setActivity((prev) => [
          {
            id: "live-audit-verify",
            title: auditRes.valid
              ? "Audit hash chain verified"
              : "Audit hash chain alert",
            detail: `${auditRes.total_entries} audit entries verified on server.`,
            time: "Just now",
            icon: "shield",
          },
          ...prev,
        ]);
      } catch {
        // Keep starter data if backend is offline
      }
    }
    void loadAdminData();
    return () => {
      active = false;
    };
  }, []);

  const visibleUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();

    return users.filter((user) => {
      const matchesQuery =
        !query ||
        [user.name, user.id, user.role, user.registered, user.status].some(
          (value) => value.toLowerCase().includes(query),
        );
      const matchesRole =
        roleFilter === "All roles" || user.role === roleFilter;
      const matchesStatus =
        statusFilter === "All statuses" || user.status === statusFilter;

      return matchesQuery && matchesRole && matchesStatus;
    });
  }, [roleFilter, statusFilter, userSearch, users]);

  const pendingVerificationCount = verificationRequests.filter(
    (request) => request.status === "Pending review",
  ).length;

  function reviewRequest(requestId: string) {
    const request = verificationRequests.find(
      (item) => item.id === requestId,
    );
    if (!request || request.status !== "Pending review") return;

    void getPortalToken("admin")
      .then((token) =>
        apiRequest(`/api/v1/doctors/${requestId}/verify`, {
          method: "POST",
          token,
        }),
      )
      .catch(() => undefined);

    setVerificationRequests((current) =>
      current.map((item) =>
        item.id === requestId ? { ...item, status: "Reviewed (demo)" } : item,
      ),
    );
    setReviewMessage(`${request.applicant} marked reviewed in this demo.`);
    setActivity((current) => [
      {
        id: `DEMO-ACT-${Date.now()}`,
        title: "Demo review marked complete",
        detail: `${request.applicant} · No real verification performed`,
        time: "Just now · Demo",
        icon: "check",
      },
      ...current.slice(0, 2),
    ]);
  }

  function clearUserFilters() {
    setUserSearch("");
    setRoleFilter("All roles");
    setStatusFilter("All statuses");
  }

  return (
    <div className={`${sharedStyles.dashboard} ${styles.adminDashboard}`}>
      {mobileNavigationOpen ? (
        <button
          aria-label="Close navigation"
          className={sharedStyles.mobileOverlay}
          onClick={() => setMobileNavigationOpen(false)}
          type="button"
        />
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
              onClick={() => setMobileNavigationOpen((open) => !open)}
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
              <input
                aria-label="Search demo users"
                onChange={(event) => setUserSearch(event.target.value)}
                placeholder="Search users"
                type="search"
                value={userSearch}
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
                  <strong>Sample platform update</strong>
                  <span>
                    {pendingVerificationCount} fictional verification requests
                    are awaiting demo review.
                  </span>
                  <Link
                    href="/admin/verification"
                    onClick={() => setNotificationsOpen(false)}
                  >
                    View demo verification
                  </Link>
                </div>
              ) : null}
            </div>
            <Link
              aria-label="Open admin settings placeholder"
              className={sharedStyles.profileButton}
              href="/admin/settings"
            >
              <span
                aria-hidden="true"
                className={`${sharedStyles.profileAvatar} ${styles.adminAvatar}`}
              >
                AD
              </span>
              <span className={sharedStyles.profileName}>Platform Admin</span>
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
              <strong>Admin dashboard demo</strong>
              <span>
                All users, organizations, totals, and activity are fictional.
                Review actions only update local demo state.
              </span>
            </span>
          </div>

          <section aria-labelledby="admin-welcome" className={styles.welcome}>
            <div>
              <p className={styles.dateLabel}>{todayLabel}</p>
              <h2 id="admin-welcome">
                Platform overview<span>.</span>
              </h2>
              <p>
                A sample view of platform accounts and administrative workflows.
              </p>
            </div>
            <span className={styles.demoBadge}>
              <span />
              Demonstration data
            </span>
          </section>

          <section
            aria-label="Platform overview metrics, demonstration data"
            className={styles.metricGrid}
          >
            <AdminMetric
              detail="Fictional platform aggregate"
              icon="profile"
              label="Total demo users"
              tone="teal"
              value="1,284"
            />
            <AdminMetric
              detail="Sample provider profiles"
              icon="wellness"
              label="Registered sample doctors"
              tone="blue"
              value="86"
            />
            <AdminMetric
              detail="Fictional pharmacy profiles"
              icon="records"
              label="Sample pharmacies"
              tone="green"
              value="34"
            />
            <AdminMetric
              detail="Local demo workflow only"
              icon="shield"
              label="Pending demo verification requests"
              tone="sand"
              value={String(pendingVerificationCount)}
            />
          </section>

          <section
            aria-labelledby="users-heading"
            className={`${sharedStyles.panel} ${styles.usersPanel}`}
          >
            <PanelHeading
              eyebrow="Fictional accounts"
              id="users-heading"
              title="User management"
              action={
                <Link
                  className={sharedStyles.subtleLink}
                  href="/admin/users"
                >
                  All users
                  <DashboardIcon name="chevron" />
                </Link>
              }
            />
            <p className={styles.tableDescription}>
              Search by name, demo ID, role, registration date, or status.
            </p>

            <fieldset className={styles.filterBar}>
              <legend className={styles.visuallyHidden}>Filter demo users</legend>
              <label className={styles.filterControl}>
                <span>Role</span>
                <select
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    if (isRoleFilter(value)) setRoleFilter(value);
                  }}
                  value={roleFilter}
                >
                  <option value="All roles">All roles</option>
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.filterControl}>
                <span>Status</span>
                <select
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    if (isStatusFilter(value)) setStatusFilter(value);
                  }}
                  value={statusFilter}
                >
                  <option value="All statuses">All statuses</option>
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
              <span aria-live="polite" className={styles.resultCount}>
                {visibleUsers.length} sample{" "}
                {visibleUsers.length === 1 ? "account" : "accounts"}
              </span>
            </fieldset>

            {visibleUsers.length > 0 ? (
              <div className={styles.tableWrap}>
                <table className={styles.userTable}>
                  <caption className={styles.visuallyHidden}>
                    Fictional user accounts with demo IDs, roles, registration
                    dates, and statuses
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">User</th>
                      <th scope="col">Demo ID</th>
                      <th scope="col">Role</th>
                      <th scope="col">Registered</th>
                      <th scope="col">Status</th>
                      <th scope="col">
                        <span className={styles.visuallyHidden}>Details</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUsers.map((user) => (
                      <tr key={user.id}>
                        <td data-label="User">
                          <strong>{user.name}</strong>
                        </td>
                        <td data-label="Demo ID">
                          <span className={styles.demoId}>{user.id}</span>
                        </td>
                        <td data-label="Role">{user.role}</td>
                        <td data-label="Registered">{user.registered}</td>
                        <td data-label="Status">
                          <span
                            className={`${styles.userStatus} ${styles[user.status.toLowerCase()]}`}
                          >
                            {user.status}
                          </span>
                        </td>
                        <td data-label="Details">
                          <button
                            aria-label={`View demo details for ${user.name}`}
                            className={styles.detailsButton}
                            onClick={() => setSelectedUser(user)}
                            type="button"
                          >
                            View details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={styles.emptyState} role="status">
                <DashboardIcon name="search" />
                <strong>No demo users match these filters.</strong>
                <span>Try another search or clear the selected filters.</span>
                <button onClick={clearUserFilters} type="button">
                  Clear search and filters
                </button>
              </div>
            )}

            {selectedUser ? (
              <aside
                aria-labelledby="user-detail-heading"
                className={styles.userDetails}
              >
                <div>
                  <p className={styles.detailEyebrow}>Fictional account</p>
                  <h3 id="user-detail-heading">{selectedUser.name}</h3>
                </div>
                <dl>
                  <div>
                    <dt>Demo ID</dt>
                    <dd>{selectedUser.id}</dd>
                  </div>
                  <div>
                    <dt>Role</dt>
                    <dd>{selectedUser.role}</dd>
                  </div>
                  <div>
                    <dt>Registration date</dt>
                    <dd>{selectedUser.registered}</dd>
                  </div>
                  <div>
                    <dt>Demo status</dt>
                    <dd>{selectedUser.status}</dd>
                  </div>
                </dl>
                <button
                  aria-label="Close user details"
                  className={styles.closeDetails}
                  onClick={() => setSelectedUser(null)}
                  type="button"
                >
                  Close details
                </button>
              </aside>
            ) : null}
            <p className={styles.footnote}>
              These accounts are fictional samples; this dashboard does not
              manage real users.
            </p>
          </section>

          <div className={styles.lowerGrid}>
            <section
              aria-labelledby="verification-heading"
              className={`${sharedStyles.panel} ${styles.adminPanel}`}
            >
              <PanelHeading
                eyebrow="Fictional applications"
                id="verification-heading"
                title="Verification overview"
                action={
                  <Link
                    className={sharedStyles.subtleLink}
                    href="/admin/verification"
                  >
                    View all
                    <DashboardIcon name="chevron" />
                  </Link>
                }
              />
              <p className={styles.panelDescription}>
                Review actions update only the visible demo status. No
                credentials or organizations are checked.
              </p>
              {reviewMessage ? (
                <p aria-live="polite" className={styles.reviewMessage} role="status">
                  <DashboardIcon name="check" />
                  {reviewMessage}
                </p>
              ) : null}
              <ul className={styles.verificationList}>
                {verificationRequests.map((request) => (
                  <li className={styles.verificationItem} key={request.id}>
                    <span className={styles.verificationIcon}>
                      <DashboardIcon
                        name={request.type === "Doctor" ? "wellness" : "records"}
                      />
                    </span>
                    <div className={styles.verificationCopy}>
                      <strong>{request.applicant}</strong>
                      <span>
                        {request.type} · {request.id}
                      </span>
                      <small>Submitted {request.submitted}</small>
                    </div>
                    <div className={styles.verificationAction}>
                      <span
                        className={`${styles.verificationStatus} ${request.status === "Pending review" ? styles.pending : styles.reviewed}`}
                      >
                        {request.status}
                      </span>
                      {request.status === "Pending review" ? (
                        <button
                          aria-label={`Mark ${request.applicant}'s request reviewed in demo`}
                          className={styles.reviewButton}
                          onClick={() => reviewRequest(request.id)}
                          type="button"
                        >
                          Review
                        </button>
                      ) : (
                        <span className={styles.reviewedLabel}>Demo only</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <p className={styles.footnote}>
                Demo review is not an approval, credential check, or real
                verification decision.
              </p>
            </section>

            <section
              aria-labelledby="activity-heading"
              className={`${sharedStyles.panel} ${styles.adminPanel}`}
            >
              <PanelHeading
                eyebrow="Sample timeline"
                id="activity-heading"
                title="Recent platform activity"
                action={
                  <Link
                    className={sharedStyles.subtleLink}
                    href="/admin/activity-logs"
                  >
                    Activity logs
                    <DashboardIcon name="chevron" />
                  </Link>
                }
              />
              <ul className={styles.activityList}>
                {activity.map((entry, index) => (
                  <li className={styles.activityItem} key={entry.id}>
                    <span className={styles.activityIcon}>
                      <DashboardIcon name={entry.icon} />
                    </span>
                    <div className={styles.activityCopy}>
                      <strong>{entry.title}</strong>
                      <span>{entry.detail}</span>
                      <time>{entry.time}</time>
                    </div>
                    {index < activity.length - 1 ? (
                      <span aria-hidden="true" className={styles.activityRail} />
                    ) : null}
                  </li>
                ))}
              </ul>
              <p className={styles.footnote}>
                Sample activity only; no real platform actions are recorded.
              </p>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
