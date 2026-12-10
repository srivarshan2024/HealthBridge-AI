"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { DashboardIcon } from "./dashboard/dashboard-icon";
import {
  DEMO_TODAY,
  usePatientDemo,
  type ConsentDurationDays,
  type PatientConsent,
} from "./patient-demo-context";
import { PatientConfirmDialog } from "./patient-confirm-dialog";
import { PatientSectionLayout } from "./patient-section-layout";
import styles from "./patient-features.module.css";

const durationOptions: Array<{
  value: ConsentDurationDays;
  label: string;
}> = [
  { value: 1, label: "1 day" },
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function getConsentStatus(consent: PatientConsent) {
  if (consent.status === "revoked") return "Revoked";
  if (consent.expiresAt <= `${DEMO_TODAY}T12:00:00.000Z`) return "Expired";
  return "Active";
}

export function PatientAccessRequestsPage() {
  const { state, isReady, respondToAccessRequest } = usePatientDemo();
  const [durationByRequest, setDurationByRequest] = useState<
    Record<string, ConsentDurationDays>
  >({});
  const pendingRequests = state.accessRequests.filter(
    (request) => request.status === "pending",
  );

  function getDuration(requestId: string): ConsentDurationDays {
    return durationByRequest[requestId] ?? 7;
  }

  function changeDuration(requestId: string, value: string) {
    const days = Number(value);
    if (days !== 1 && days !== 7 && days !== 30 && days !== 90) return;
    setDurationByRequest((current) => ({ ...current, [requestId]: days }));
  }

  return (
    <PatientSectionLayout
      activeHref="/patient/access-requests"
      title="Doctor access requests"
    >
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Privacy workspace</p>
            <h2>Review sample access requests</h2>
            <p>
              Approval and decline actions only update fictional demo state in
              this browser.
            </p>
          </div>
          <span className={styles.demoBadge}>NO REAL AUTHORIZATION</span>
        </div>

        <div className={styles.inlineNotice} role="note">
          <DashboardIcon name="shield" />
          <span>
            These simulated requests do not grant, deny, or control real
            medical-record access.
          </span>
        </div>

        {pendingRequests.length ? (
          <div className={styles.requestList}>
            {pendingRequests.map((request) => (
              <article className={styles.panel} key={request.id}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.eyebrow}>Fictional provider request</p>
                    <h3>{request.doctor}</h3>
                    <p className={styles.mutedText}>{request.specialty}</p>
                    <p className={styles.mutedText}>
                      Requested patient: {request.patientName}
                    </p>
                  </div>
                  <span className={styles.pendingBadge}>Awaiting your choice</span>
                </div>
                <dl className={styles.detailGrid}>
                  <div>
                    <dt>Requested demo record categories</dt>
                    <dd>{request.scope.join(", ")}</dd>
                  </div>
                  <div>
                    <dt>Sample reason</dt>
                    <dd>{request.reason}</dd>
                  </div>
                  <div>
                    <dt>Submitted</dt>
                    <dd>{formatDateTime(request.submittedAt)}</dd>
                  </div>
                </dl>
                <div className={styles.requestControls}>
                  <label className={styles.field} htmlFor={`duration-${request.id}`}>
                    <span>Demo consent duration if approved</span>
                    <select
                      disabled={!isReady}
                      id={`duration-${request.id}`}
                      onChange={(event) =>
                        changeDuration(request.id, event.target.value)
                      }
                      value={getDuration(request.id)}
                    >
                      {durationOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className={styles.actionGroup}>
                    <button
                      className={styles.secondaryButton}
                      disabled={!isReady}
                      onClick={() =>
                        respondToAccessRequest(request.id, "decline")
                      }
                      type="button"
                    >
                      Decline demo request
                    </button>
                    <button
                      className={styles.primaryButton}
                      disabled={!isReady}
                      onClick={() =>
                        respondToAccessRequest(
                          request.id,
                          "approve",
                          getDuration(request.id),
                        )
                      }
                      type="button"
                    >
                      Approve demo consent
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState} role="status">
            <strong>No pending demo requests</strong>
            <span>Reviewed sample requests remain listed below.</span>
          </div>
        )}

        <section aria-labelledby="reviewed-requests-heading" className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <p className={styles.eyebrow}>Local demo state</p>
              <h3 id="reviewed-requests-heading">Previously reviewed</h3>
            </div>
          </div>
          {state.accessRequests.some((request) => request.status !== "pending") ? (
            <ul className={styles.timelineList}>
              {state.accessRequests
                .filter((request) => request.status !== "pending")
                .map((request) => (
                  <li className={styles.timelineItem} key={request.id}>
                    <span className={styles.timelineIcon}>
                      <DashboardIcon
                        name={request.status === "approved" ? "check" : "close"}
                      />
                    </span>
                    <div>
                      <strong>{request.doctor}</strong>
                      <span>
                        For {request.patientName} · {request.scope.join(", ")} ·{" "}
                        {request.status === "approved"
                          ? "Approved in demo"
                          : "Declined in demo"}
                      </span>
                      {request.respondedAt ? (
                        <small>{formatDateTime(request.respondedAt)}</small>
                      ) : null}
                    </div>
                    {request.grantId ? (
                      <Link
                        className={styles.textButton}
                        href="/patient/consents"
                      >
                        View consent
                      </Link>
                    ) : null}
                  </li>
                ))}
            </ul>
          ) : (
            <p className={styles.mutedText}>
              No sample requests have been reviewed in this browser.
            </p>
          )}
        </section>
      </section>
    </PatientSectionLayout>
  );
}

export function PatientConsentsPage() {
  const { state, isReady, revokeConsent } = usePatientDemo();
  const consentHeadingRef = useRef<HTMLHeadingElement>(null);
  const [consentToRevoke, setConsentToRevoke] =
    useState<PatientConsent | null>(null);
  const consents = [...state.consents].sort((left, right) =>
    right.grantedAt.localeCompare(left.grantedAt),
  );

  return (
    <PatientSectionLayout
      activeHref="/patient/consents"
      title="Consent management"
    >
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Privacy workspace</p>
            <h2>Manage demo consent grants</h2>
            <p>
              Review fictional scopes and durations, or revoke a grant in the
              local demonstration.
            </p>
          </div>
          <span className={styles.demoBadge}>SIMULATED CONSENT</span>
        </div>

        <div className={styles.inlineNotice} role="note">
          <DashboardIcon name="shield" />
          <span>
            This screen does not enforce access control or authorize access to
            real records. Revocation changes only the demo status.
          </span>
        </div>

        <section aria-labelledby="consent-list-heading" className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <p className={styles.eyebrow}>Approved demo requests</p>
              <h3
                id="consent-list-heading"
                ref={consentHeadingRef}
                tabIndex={-1}
              >
                Consent grants
              </h3>
            </div>
            <span className={styles.countBadge}>{consents.length}</span>
          </div>

          {consents.length ? (
            <ul className={styles.consentList}>
              {consents.map((consent) => {
                const status = getConsentStatus(consent);
                return (
                  <li className={styles.consentItem} key={consent.id}>
                    <div className={styles.consentDetails}>
                      <div className={styles.consentTitle}>
                        <strong>{consent.doctor}</strong>
                        <span
                          className={
                            status === "Active"
                              ? styles.activeBadge
                              : styles.mutedBadge
                          }
                        >
                          {status} · Demo
                        </span>
                      </div>
                      <span>Patient: {consent.patientName}</span>
                      <span>Scope: {consent.scope.join(", ")}</span>
                      <small>
                        Granted {formatDateTime(consent.grantedAt)} · Expires{" "}
                        {formatDateTime(consent.expiresAt)}
                      </small>
                      {consent.revokedAt ? (
                        <small>
                          Revoked {formatDateTime(consent.revokedAt)}
                        </small>
                      ) : null}
                    </div>
                    {status === "Active" ? (
                      <button
                        className={styles.dangerButton}
                        disabled={!isReady}
                        onClick={() => setConsentToRevoke(consent)}
                        type="button"
                      >
                        Revoke demo access
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.emptyState} role="status">
              No demo consent grants are available.
            </p>
          )}
        </section>
      </section>
      <PatientConfirmDialog
        confirmLabel="Revoke demo consent"
        description={`This only changes the local demo status for ${consentToRevoke?.doctor ?? "this provider"}. It does not change real medical-record access.`}
        onCancel={() => setConsentToRevoke(null)}
        onConfirm={() => {
          if (consentToRevoke) revokeConsent(consentToRevoke.id);
          setConsentToRevoke(null);
        }}
        onClosed={() => consentHeadingRef.current?.focus()}
        open={consentToRevoke !== null}
        title="Revoke this demo consent?"
      />
    </PatientSectionLayout>
  );
}

export function PatientAccessHistoryPage() {
  const { state } = usePatientDemo();
  const events = [...state.accessHistory].sort((left, right) =>
    right.accessedAt.localeCompare(left.accessedAt),
  );

  return (
    <PatientSectionLayout
      activeHref="/patient/access-history"
      title="Medical record access history"
    >
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Fictional audit history</p>
            <h2>Who accessed sample records</h2>
            <p>
              Review the fictional accessor, sample record, and event
              timestamp.
            </p>
          </div>
          <span className={styles.demoBadge}>DEMO ACCESS LOG</span>
        </div>

        <div className={styles.inlineNotice} role="note">
          These seeded entries are illustrative only. They are not produced by
          a real access-control or audit system.
        </div>

        <section aria-labelledby="access-history-heading" className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <p className={styles.eyebrow}>Sample events</p>
              <h3 id="access-history-heading">Record access</h3>
            </div>
            <span className={styles.countBadge}>{events.length}</span>
          </div>
          {events.length ? (
            <ul className={styles.timelineList}>
              {events.map((event) => {
                const consent = state.consents.find(
                  (item) => item.id === event.consentId,
                );
                const currentStatus = consent
                  ? getConsentStatus(consent)
                  : "No current demo consent";
                return (
                  <li className={styles.timelineItem} key={event.id}>
                    <span className={styles.timelineIcon}>
                      <DashboardIcon name="records" />
                    </span>
                    <div>
                      <strong>{event.accessor}</strong>
                      <span>Viewed sample record: {event.record}</span>
                      <small>{formatDateTime(event.accessedAt)}</small>
                    </div>
                    <span
                      className={
                        currentStatus === "Active"
                          ? styles.activeBadge
                          : styles.mutedBadge
                      }
                    >
                      Current grant: {currentStatus} · Demo
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.emptyState} role="status">
              No fictional record-access events are available.
            </p>
          )}
        </section>
      </section>
    </PatientSectionLayout>
  );
}
