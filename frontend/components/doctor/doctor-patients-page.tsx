"use client";

import Link from "next/link";
import { useState } from "react";
import {
  PRESCRIPTION_CONSENT_SCOPE,
  useHealthBridgeDemo,
} from "../patient/patient-demo-context";
import { doctorSamplePatients, DEMO_DOCTOR_ID, DEMO_DOCTOR_NAME, DEMO_PATIENT_ID } from "./doctor-demo-data";
import { doctorAccessLabel, getDoctorPatientAccess } from "./doctor-access-utils";
import { DoctorSectionLayout } from "./doctor-section-layout";
import styles from "./doctor-features.module.css";

export function DoctorPatientsPage({
  initialPatientId,
}: {
  initialPatientId?: string;
}) {
  const { state, isReady, requestPatientAccess } = useHealthBridgeDemo();
  const [patientId, setPatientId] = useState(
    initialPatientId === undefined
      ? DEMO_PATIENT_ID
      : doctorSamplePatients.some((patient) => patient.id === initialPatientId)
        ? initialPatientId
        : "",
  );
  const selectedPatient =
    doctorSamplePatients.find((patient) => patient.id === patientId);
  const linkedToPatientPortal = selectedPatient?.patientPortalLinked ?? false;
  const access = getDoctorPatientAccess(
    state.consents,
    state.accessRequests,
    selectedPatient?.id ?? "",
    DEMO_DOCTOR_ID,
  );
  const canRequestAccess =
    Boolean(selectedPatient) &&
    linkedToPatientPortal &&
    isReady &&
    access.status !== "active" &&
    access.status !== "pending";

  function handleRequestAccess() {
    if (!selectedPatient) return;
    requestPatientAccess({
      patientId: selectedPatient.id,
      patientName: selectedPatient.name,
      doctorId: DEMO_DOCTOR_ID,
      doctor: DEMO_DOCTOR_NAME,
      specialty: "Primary care · Sample provider",
      scope: [
        "Visit summaries",
        "Sample report previews",
        "Clinical notes",
        PRESCRIPTION_CONSENT_SCOPE,
      ],
      reason: "Sample request to review shared care context.",
    });
  }

  return (
    <DoctorSectionLayout activeHref="/doctor/patients" title="Patients and access">
      <div className={styles.featurePage}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Patient access workspace</p>
            <h2>Review sample patient access</h2>
            <p>
              Protected sample records stay hidden until the selected patient
              has active demo consent for this doctor.
            </p>
          </div>
          <span className={styles.demoBadge}>DEMO AUTHORIZATION ONLY</span>
        </div>

        <div className={styles.notice} role="note">
          This local workflow does not authenticate users or authorize access
          to real records. The Patient portal can review demo requests in the
          same browser.
        </div>

        <section aria-labelledby="selected-patient-heading" className={styles.panel}>
          <div className={styles.fieldGrid}>
            <label className={styles.field} htmlFor="doctor-demo-patient">
              Select a fictional patient
              <select
                id="doctor-demo-patient"
                required
                onChange={(event) => setPatientId(event.target.value)}
                value={patientId}
              >
                <option value="">Select a fictional patient</option>
                {doctorSamplePatients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.name} · {patient.id}
                  </option>
                ))}
              </select>
              <span className={styles.fieldHint}>
                The list contains invented dashboard examples only.
              </span>
            </label>
            <div>
              <p className={styles.eyebrow}>Selected profile</p>
              <h3 id="selected-patient-heading">
                {selectedPatient?.name ?? "No patient selected"}
              </h3>
              <p className={styles.panelDescription}>
                {selectedPatient
                  ? `Fictional patient ID: ${selectedPatient.id} · Last visit: ${selectedPatient.lastVisit}`
                  : "Select a patient from the fictional directory."}
              </p>
            </div>
          </div>
        </section>

        {!selectedPatient ? (
          <div className={styles.panel} role="status">
            Choose a listed patient to review that sample&apos;s access status.
          </div>
        ) : linkedToPatientPortal ? (
          <section aria-labelledby="consent-status-heading" className={styles.panel}>
            <div className={styles.statusHeader}>
              <div>
                <p className={styles.eyebrow}>Consent status and validity</p>
                <h3 id="consent-status-heading">Patient decision</h3>
              </div>
              <span
                className={`${styles.statusBadge} ${
                  access.status === "active"
                    ? styles.activeStatus
                    : access.status === "pending"
                      ? styles.pendingStatus
                      : access.status === "expired"
                        ? styles.expiredStatus
                        : access.status === "revoked"
                          ? styles.revokedStatus
                          : styles.noneStatus
                }`}
                role="status"
              >
                {!isReady ? "Loading demo state" : doctorAccessLabel(access)}
              </span>
            </div>
            {!isReady ? (
              <p className={styles.panelDescription}>
                Checking saved demo consent before showing any protected
                sample records.
              </p>
            ) : access.status === "active" ? (
              <dl className={styles.detailsList}>
                <div>
                  <dt>Demo scope</dt>
                  <dd>{access.consent.scope.join(", ")}</dd>
                </div>
                <div>
                  <dt>Granted by patient</dt>
                  <dd>{access.consent.patientName}</dd>
                </div>
                <div>
                  <dt>Valid until</dt>
                  <dd>
                    {new Date(access.consent.expiresAt).toLocaleDateString(
                      "en-US",
                      { month: "short", day: "numeric", year: "numeric" },
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Record access</dt>
                  <dd>Demo only · not enforced by a service</dd>
                </div>
              </dl>
            ) : access.status === "pending" ? (
              <div className={styles.statusDetails}>
                <strong>Waiting for a Patient demo decision.</strong>
                <span>Requested scope: {access.request.scope.join(", ")}</span>
                <Link
                  className={styles.textButton}
                  href="/patient/access-requests"
                >
                  Open Patient demo requests
                </Link>
              </div>
            ) : (
              <div className={styles.statusDetails}>
                <strong>
                  {access.status === "expired"
                    ? "This demo grant has expired."
                    : access.status === "revoked"
                      ? "The Patient revoked this demo grant."
                      : access.status === "declined"
                        ? "The Patient declined the previous demo request."
                        : "No request has been submitted for this sample patient."}
                </strong>
                {access.consent ? (
                  <span>
                    Previous demo grant expiry:{" "}
                    {new Date(access.consent.expiresAt).toLocaleDateString(
                      "en-US",
                      { month: "short", day: "numeric", year: "numeric" },
                    )}
                  </span>
                ) : null}
                {access.request ? (
                  <span>Previous request: {access.request.status} · Demo</span>
                ) : null}
              </div>
            )}
            {canRequestAccess ? (
              <div className={styles.buttonRow}>
                <button
                  className={styles.primaryButton}
                  onClick={handleRequestAccess}
                  type="button"
                >
                  Request demo record access
                </button>
                <Link
                  className={styles.secondaryButton}
                  href="/doctor/records"
                >
                  Open protected records
                </Link>
              </div>
            ) : access.status === "active" ? (
              <div className={styles.buttonRow}>
                <Link
                  className={styles.primaryButton}
                  href="/doctor/records"
                >
                  View records and clinical notes
                </Link>
              </div>
            ) : null}
          </section>
        ) : (
          <div className={styles.panel} role="status">
            <h3>No linked Patient demo record set</h3>
            <p className={styles.panelDescription}>
              This directory row is fictional but has no corresponding
              Patient-portal records in the demo. No protected details are
              available for it.
            </p>
            <Link
              className={styles.textButton}
              href={`/doctor/patients/${DEMO_PATIENT_ID}`}
            >
              Open the linked Alex Morgan demo profile
            </Link>
          </div>
        )}
      </div>
    </DoctorSectionLayout>
  );
}
