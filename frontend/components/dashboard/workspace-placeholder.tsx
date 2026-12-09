import Link from "next/link";
import {
  DashboardIcon,
  type DashboardIconName,
} from "../patient/dashboard/dashboard-icon";
import styles from "../patient/dashboard/patient-dashboard.module.css";

export type WorkspaceSection = {
  title: string;
  description: string;
  icon: DashboardIconName;
};

export function WorkspacePlaceholder({
  workspace,
  eyebrow,
  section,
  page,
  sections,
  dashboardHref,
  notice,
}: {
  workspace: "Patient" | "Doctor" | "Pharmacy" | "Admin";
  eyebrow: string;
  section: string;
  page: WorkspaceSection;
  sections: Record<string, WorkspaceSection>;
  dashboardHref: string;
  notice: string;
}) {
  return (
    <main className={styles.placeholderPage}>
      <section
        aria-labelledby="placeholder-title"
        className={styles.placeholderCard}
      >
        <Link
          aria-label={`HealthBridge-AI ${workspace.toLowerCase()} dashboard`}
          className={styles.brand}
          href={dashboardHref}
        >
          <span aria-hidden="true" className={styles.brandMark}>
            <DashboardIcon className={styles.brandHeart} name="heart" />
            <span>+</span>
          </span>
          <span className={styles.brandText}>
            HealthBridge<span>-AI</span>
          </span>
        </Link>

        <p className={styles.placeholderEyebrow}>{eyebrow}</p>
        <h1 id="placeholder-title">{page.title}</h1>
        <p className={styles.placeholderDescription}>{page.description}</p>

        <div className={styles.placeholderNotice} role="note">
          <DashboardIcon name="shield" />
          <span>
            <strong>Demo placeholder.</strong> {notice}
          </span>
        </div>

        <nav
          aria-label={`${workspace} workspace sections`}
          className={styles.placeholderLinks}
        >
          <span>Explore other sections</span>
          {Object.entries(sections)
            .filter(([slug]) => slug !== section)
            .map(([slug, item]) => (
              <Link href={`/${workspace.toLowerCase()}/${slug}`} key={slug}>
                <DashboardIcon name={item.icon} />
                {item.title}
              </Link>
            ))}
        </nav>

        <div className={styles.placeholderActions}>
          <Link className={styles.primaryButton} href={dashboardHref}>
            <DashboardIcon name="overview" />
            Back to overview
          </Link>
        </div>
      </section>
    </main>
  );
}
