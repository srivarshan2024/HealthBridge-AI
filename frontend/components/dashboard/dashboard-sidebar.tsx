"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { DashboardIcon, type DashboardIconName } from "../patient/dashboard/dashboard-icon";
import styles from "../patient/dashboard/patient-dashboard.module.css";

const focusableSelector =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export type DashboardNavigationItem = {
  label: string;
  href: string;
  icon: DashboardIconName;
};

export type DashboardNavigationGroup = {
  label: string;
  links: DashboardNavigationItem[];
};

export function DashboardSidebar({
  workspace,
  brandHref,
  activeHref,
  sidebarId,
  groups,
  isOpen,
  onNavigate,
}: {
  workspace: "Patient" | "Doctor" | "Pharmacy" | "Admin";
  brandHref: string;
  activeHref: string;
  sidebarId: string;
  groups: DashboardNavigationGroup[];
  isOpen: boolean;
  onNavigate: () => void;
}) {
  const sidebarRef = useRef<HTMLElement>(null);
  const wasOpenOnMobile = useRef(false);

  useEffect(() => {
    if (isOpen && window.matchMedia("(max-width: 760px)").matches) {
      wasOpenOnMobile.current = true;
      sidebarRef.current
        ?.querySelector<HTMLElement>(focusableSelector)
        ?.focus();
    } else if (!isOpen && wasOpenOnMobile.current) {
      wasOpenOnMobile.current = false;
      document
        .querySelector<HTMLButtonElement>(`[aria-controls="${sidebarId}"]`)
        ?.focus();
    }
  }, [isOpen, sidebarId]);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (!window.matchMedia("(max-width: 760px)").matches) return;

      if (event.key === "Escape") {
        event.preventDefault();
        onNavigate();
        return;
      }

      if (event.key !== "Tab") return;

      const sidebar = sidebarRef.current;
      const focusable = sidebar?.querySelectorAll<HTMLElement>(focusableSelector);
      if (!sidebar || !focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const focusIsOutsideSidebar = !sidebar.contains(document.activeElement);

      if (event.shiftKey && (document.activeElement === first || focusIsOutsideSidebar)) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || focusIsOutsideSidebar)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onNavigate]);

  return (
    <aside
      aria-label={`${workspace} dashboard navigation`}
      className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""}`}
      id={sidebarId}
      ref={sidebarRef}
    >
      <div className={styles.sidebarTop}>
        <Link
          aria-label="HealthBridge-AI dashboard"
          className={styles.brand}
          href={brandHref}
          onClick={onNavigate}
        >
          <span aria-hidden="true" className={styles.brandMark}>
            <DashboardIcon className={styles.brandHeart} name="heart" />
            <span>+</span>
          </span>
          <span className={styles.brandText}>
            HealthBridge<span>-AI</span>
          </span>
        </Link>
        <span className={styles.workspaceLabel}>
          {workspace.toUpperCase()} SPACE
        </span>
      </div>

      <nav className={styles.sidebarNavigation}>
        {groups.map((group) => (
          <div className={styles.sidebarGroup} key={group.label}>
            <span className={styles.navigationLabel}>{group.label}</span>
            <ul className={styles.navigationList}>
              {group.links.map((link) => {
                const active = link.href === activeHref;
                return (
                  <li key={link.href}>
                    <Link
                      aria-current={active ? "page" : undefined}
                      className={`${styles.navigationLink} ${active ? styles.navigationLinkActive : ""}`}
                      href={link.href}
                      onClick={onNavigate}
                    >
                      <DashboardIcon
                        className={styles.navigationIcon}
                        name={link.icon}
                      />
                      <span>{link.label}</span>
                      {active ? (
                        <span className={styles.activeIndicator} />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={styles.sidebarFooter}>
        <span className={styles.sidebarFooterIcon}>
          <DashboardIcon name="shield" />
        </span>
        <div>
          <strong>Sample dashboard</strong>
          <span>Demo content only</span>
        </div>
      </div>
    </aside>
  );
}
