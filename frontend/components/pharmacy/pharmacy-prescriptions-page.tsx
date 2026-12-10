"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  hasActivePrescriptionDemoConsent,
  useHealthBridgeDemo,
} from "../patient/patient-demo-context";
import { PharmacyFeatureLayout } from "./pharmacy-feature-layout";
import {
  formatPharmacyCode,
  getDispensedQuantity,
  getPharmacyPrescriptionStatus,
  pharmacyStatusLabel,
} from "./pharmacy-demo-utils";
import styles from "./pharmacy-features.module.css";

type QueueFilter = "all" | "ready" | "attention";

function isAttentionStatus(status: string) {
  return status !== "available";
}

export function PharmacyPrescriptionsPage() {
  const { state, isReady } = useHealthBridgeDemo();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<QueueFilter>("all");
  const visiblePrescriptions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return state.doctorPrescriptions.filter((prescription) => {
      const hasConsent = hasActivePrescriptionDemoConsent(
        state.consents,
        prescription.patientId,
        prescription.doctorId,
      );
      if (!hasConsent) return !normalized && filter !== "ready";
      const status = getPharmacyPrescriptionStatus(prescription, state.consents);
      if (filter === "ready" && status !== "available") return false;
      if (filter === "attention" && !isAttentionStatus(status)) return false;
      if (!normalized) return true;
      return [
        prescription.id,
        formatPharmacyCode(prescription.id),
        prescription.patientName,
        prescription.medicine,
        prescription.status,
        prescription.validUntil,
      ].some((value) => value.toLowerCase().includes(normalized));
    });
  }, [filter, query, state.consents, state.doctorPrescriptions]);

  return (
    <PharmacyFeatureLayout
      activeHref="/pharmacy/prescriptions"
      eyebrow="Prescription details and status"
      title="Doctor demo prescription queue"
    >
      <section aria-labelledby="queue-search-heading" className={styles.panel}>
        <h3 id="queue-search-heading">Find a fictional prescription</h3>
        <p className={styles.panelDescription}>
          Queue items are shared from the Doctor demo. Only an active,
          unexpired Patient-approved prescription-sharing scope reveals
          prescription details.
        </p>
        <div className={styles.fieldGrid}>
          <label className={styles.field} htmlFor="pharmacy-queue-search">
            Search reference, fictional patient, medicine, or status
            <input
              autoComplete="off"
              id="pharmacy-queue-search"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search demo queue"
              type="search"
              value={query}
            />
          </label>
        </div>
        <div aria-label="Filter demo prescriptions" className={styles.buttonRow} role="group">
          {(["all", "ready", "attention"] as const).map((value) => (
            <button
              aria-pressed={filter === value}
              className={filter === value ? styles.primaryButton : styles.secondaryButton}
              key={value}
              onClick={() => setFilter(value)}
              type="button"
            >
              {value === "all" ? "All" : value === "ready" ? "Available" : "Needs review"}
            </button>
          ))}
        </div>
      </section>

      {!isReady ? (
        <p className={styles.notice} role="status">
          Loading browser-local fictional prescription data.
        </p>
      ) : visiblePrescriptions.length ? (
        <ul aria-label="Doctor demo prescription queue" className={styles.queueList}>
          {visiblePrescriptions.map((prescription) => {
            const consentActive = hasActivePrescriptionDemoConsent(
              state.consents,
              prescription.patientId,
              prescription.doctorId,
            );
            const status = getPharmacyPrescriptionStatus(
              prescription,
              state.consents,
            );
            const remaining = Math.max(
              0,
              prescription.quantity -
                getDispensedQuantity(
                  prescription.id,
                  state.pharmacyTransactions,
                ),
            );
            const extensions = state.treatmentExtensions.filter(
              (extension) =>
                extension.prescriptionId === prescription.id &&
                extension.patientId === prescription.patientId &&
                extension.doctorId === prescription.doctorId,
            );
            return (
              <li className={styles.queueItem} key={prescription.id}>
                <div className={styles.queueHeader}>
                  <div>
                    <p className={styles.eyebrow}>Prescription reference</p>
                    <h3>
                      {consentActive
                        ? formatPharmacyCode(prescription.id)
                        : "Details withheld"}
                    </h3>
                    <p>
                      {consentActive
                        ? `${prescription.patientName} · ${prescription.medicine}`
                        : "No active prescription-sharing consent is available for this Doctor demo."}
                    </p>
                  </div>
                  <span className={`${styles.statusBadge} ${styles[status === "consent-required" ? "consentRequired" : status === "not-signed" ? "notSigned" : status]}`}>
                    {pharmacyStatusLabel(status)}
                  </span>
                </div>
                {consentActive ? (
                  <>
                    <div className={styles.queueMeta}>
                      <span>Doctor lifecycle: {prescription.status}</span>
                      <span>Valid through: {prescription.validUntil} · Demo date</span>
                      <span>
                        Quantity: {prescription.quantity} total · {remaining} remaining demo units
                      </span>
                      <span>
                        {prescription.dosage} · {prescription.frequency} ·{" "}
                        {prescription.durationDays} days
                      </span>
                    </div>
                    {prescription.durationDays >= 30 ? (
                      <p className={styles.longTermNote}>
                        Longer-duration sample medicine ({prescription.durationDays} days).
                        This is descriptive only and does not determine real refill eligibility.
                      </p>
                    ) : null}
                    {extensions.length ? (
                      <ul
                        aria-label={`Demo extension requests for ${formatPharmacyCode(prescription.id)}`}
                        className={styles.extensionList}
                      >
                        {extensions.map((extension) => (
                          <li className={styles.extensionItem} key={extension.id}>
                            <div className={styles.extensionHeader}>
                              <h3>Treatment extension request · DEMO</h3>
                              <span className={styles.statusBadge}>
                                Pending review · Demo
                              </span>
                            </div>
                            <p>
                              Requested {extension.durationDays} days. Reason:
                              {" "}{extension.reason}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <div className={styles.buttonRow}>
                      <Link
                        className={styles.secondaryButton}
                        href="/pharmacy/verification"
                      >
                        Open verification demo
                      </Link>
                      {status === "available" ? (
                        <Link
                          className={styles.primaryButton}
                          href="/pharmacy/dispensing"
                        >
                          Continue to dispensing demo
                        </Link>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.emptyState} role="status">
          <strong>
            {state.doctorPrescriptions.length
              ? "No prescriptions match this filter."
              : "No Doctor demo prescriptions are available."}
          </strong>
          <span>
            Create a fictional prescription in the Doctor workspace, then
            approve its prescription-sharing request in the Patient demo.
          </span>
          <Link className={styles.textButton} href="/doctor/prescriptions">
            Open Doctor prescription demo
          </Link>
          {!state.doctorPrescriptions.length ? (
            <Link className={styles.textButton} href="/patient/access-requests">
              Review Patient demo access requests
            </Link>
          ) : null}
        </div>
      )}
    </PharmacyFeatureLayout>
  );
}
