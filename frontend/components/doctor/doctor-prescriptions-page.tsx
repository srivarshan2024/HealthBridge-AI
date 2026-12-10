"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  PRESCRIPTION_CONSENT_SCOPE,
  useHealthBridgeDemo,
  type DoctorPrescriptionStatus,
} from "../patient/patient-demo-context";
import {
  DEMO_DOCTOR_ID,
  DEMO_DOCTOR_NAME,
  doctorSamplePatients,
} from "./doctor-demo-data";
import { doctorAccessLabel, getDoctorPatientAccess } from "./doctor-access-utils";
import { DoctorSectionLayout } from "./doctor-section-layout";
import styles from "./doctor-features.module.css";

function getStatusLabel(status: DoctorPrescriptionStatus) {
  switch (status) {
    case "draft":
      return "Draft · Demo";
    case "pending-review":
      return "Pending review · Demo";
    case "signed-demo":
      return "Signed · DEMO only";
    case "discontinued":
      return "Discontinued · Demo";
    case "revoked-demo":
      return "Revoked · DEMO only";
  }
}

function getNextStatus(status: DoctorPrescriptionStatus) {
  if (status === "draft") return "pending-review";
  if (status === "pending-review") return "signed-demo";
  return null;
}

export function DoctorPrescriptionsPage({
  initialPatientId,
}: {
  initialPatientId?: string;
}) {
  const {
    state,
    isReady,
    createDoctorPrescription,
    transitionDoctorPrescription,
    requestTreatmentExtension,
  } = useHealthBridgeDemo();
  const [patientId, setPatientId] = useState(
    initialPatientId === undefined
      ? ""
      : doctorSamplePatients.some((patient) => patient.id === initialPatientId)
        ? initialPatientId
        : "",
  );
  const [medicine, setMedicine] = useState("");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState("");
  const [durationDays, setDurationDays] = useState("7");
  const [quantity, setQuantity] = useState("30");
  const [validUntil, setValidUntil] = useState("2027-01-08");
  const [instructions, setInstructions] = useState("");
  const [extensionPrescriptionId, setExtensionPrescriptionId] = useState("");
  const [extensionDurationDays, setExtensionDurationDays] = useState("30");
  const [extensionReason, setExtensionReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const patient = doctorSamplePatients.find((item) => item.id === patientId);
  const access = getDoctorPatientAccess(
    state.consents,
    state.accessRequests,
    patient?.id ?? "",
    DEMO_DOCTOR_ID,
  );
  const prescriptions = state.doctorPrescriptions.filter(
    (prescription) =>
      prescription.patientId === patient?.id &&
      prescription.doctorId === DEMO_DOCTOR_ID,
  );
  const signedPrescriptions = prescriptions.filter(
    (prescription) => prescription.status === "signed-demo",
  );
  const extensions = state.treatmentExtensions.filter(
    (extension) =>
      extension.patientId === patient?.id &&
      extension.doctorId === DEMO_DOCTOR_ID,
  );

  function createPrescription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!patient) {
      setError("Select a fictional patient before saving a draft.");
      return;
    }
    const parsedDuration = Number(durationDays);
    if (
      !patient.id ||
      !medicine.trim() ||
      !dosage.trim() ||
      !frequency ||
      !Number.isInteger(parsedDuration) ||
      parsedDuration < 1 ||
      parsedDuration > 365 ||
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) < 1 ||
      Number(quantity) > 1000 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)
    ) {
      setError(
        "Complete each required field. Duration must be 1–365 days and quantity 1–1,000 units.",
      );
      return;
    }

    const id = createDoctorPrescription({
      patientId: patient.id,
      patientName: patient.name,
      doctorId: DEMO_DOCTOR_ID,
      doctorName: DEMO_DOCTOR_NAME,
      medicine: medicine.trim(),
      dosage: dosage.trim(),
      frequency,
      durationDays: parsedDuration,
      quantity: Number(quantity),
      validUntil,
      instructions: instructions.trim(),
    });
    if (!id) {
      setError("A prescription draft requires active demo consent.");
      return;
    }
    setMedicine("");
    setDosage("");
    setFrequency("");
    setDurationDays("7");
    setQuantity("30");
    setValidUntil("2027-01-08");
    setInstructions("");
    setMessage("Fictional prescription saved as a draft in this browser.");
  }

  function createExtension(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!patient) {
      setError("Select a fictional patient before requesting an extension.");
      return;
    }
    const parsedDuration = Number(extensionDurationDays);
    if (
      !extensionPrescriptionId ||
      !extensionReason.trim() ||
      !Number.isInteger(parsedDuration) ||
      parsedDuration < 1 ||
      parsedDuration > 365
    ) {
      setError("Choose a signed demo prescription, duration, and reason.");
      return;
    }
    const id = requestTreatmentExtension({
      prescriptionId: extensionPrescriptionId,
      patientId: patient.id,
      doctorId: DEMO_DOCTOR_ID,
      doctorName: DEMO_DOCTOR_NAME,
      durationDays: parsedDuration,
      reason: extensionReason.trim(),
    });
    if (!id) {
      setError("The demo extension could not be saved. Check consent and status.");
      return;
    }
    setExtensionReason("");
    setMessage("Demo extension request saved with pending review status.");
  }

  return (
    <DoctorSectionLayout
      activeHref="/doctor/prescriptions"
      title="Prescription workspace"
    >
      <div className={styles.featurePage}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Prescription workflow demo</p>
            <h2>Create, review, and track sample prescriptions</h2>
            <p>
              Every entry is fictional. Nothing here is clinical guidance,
              transmitted to a pharmacy, or a valid prescription.
            </p>
          </div>
          <span className={styles.demoBadge}>NO REAL PRESCRIBING</span>
        </div>

        <section className={styles.panel}>
          <label className={styles.field} htmlFor="prescription-patient">
            Patient selection
            <select
              id="prescription-patient"
              required
              onChange={(event) => {
                setPatientId(event.target.value);
                setMessage("");
                setError("");
              }}
              value={patientId}
            >
              <option value="">Select a fictional patient</option>
              {doctorSamplePatients.map((samplePatient) => (
                <option key={samplePatient.id} value={samplePatient.id}>
                  {samplePatient.name} · {samplePatient.id}
                </option>
              ))}
            </select>
            <span className={styles.fieldHint}>
              Fictional sample profiles only; select one to check demo consent.
            </span>
          </label>
        </section>

        {!patient ? (
          <div className={styles.panel} role="status">
            Select a fictional patient to check demo consent and continue.
          </div>
        ) : !isReady ? (
          <div className={styles.panel} role="status">
            Checking saved demo consent. Prescription details remain hidden
            until this check finishes.
          </div>
        ) : access.status !== "active" ||
          !access.consent.scope.includes(PRESCRIPTION_CONSENT_SCOPE) ? (
          <section aria-labelledby="prescription-locked-heading" className={styles.panel}>
            <div className={styles.statusHeader}>
              <h3 id="prescription-locked-heading">Consent required</h3>
              <span className={`${styles.statusBadge} ${styles.noneStatus}`}>
                {access.status === "active"
                  ? "Prescription-sharing scope required"
                  : doctorAccessLabel(access)}
              </span>
            </div>
            <p className={styles.panelDescription}>
              Prescription drafts and protected workflow data are unavailable
              without active demo consent for this doctor and patient,
              including the prescription-sharing scope.
            </p>
            <div className={styles.buttonRow}>
              <Link
                className={styles.primaryButton}
                href={`/doctor/patients/${patient.id}`}
              >
                Review patient access status
              </Link>
              {access.status === "pending" ? (
                <Link
                  className={styles.secondaryButton}
                  href="/patient/access-requests"
                >
                  Open Patient demo request
                </Link>
              ) : null}
            </div>
          </section>
        ) : !patient.patientPortalLinked ? (
          <section className={styles.panel} role="status">
            <h3>No linked prescription demo data</h3>
            <p className={styles.panelDescription}>
              This sample profile has no linked Patient portal data. Protected
              prescription workflow is unavailable.
            </p>
          </section>
        ) : (
          <>
            <div className={styles.notice} role="note">
              Simulated signing only: no cryptographic, legally valid, or
              pharmacy-verifiable signature is created. The QR-style art below
              is decorative and does not encode prescription information.
            </div>

            <section aria-labelledby="create-prescription-heading" className={styles.panel}>
              <p className={styles.eyebrow}>Patient-approved local demo</p>
              <h3 id="create-prescription-heading">Create a prescription draft</h3>
              <p className={styles.panelDescription}>
                Enter fictional values to exercise the form. This interface
                does not recommend medicines or treatment.
              </p>
              <form onSubmit={createPrescription}>
                <div className={styles.fieldGrid}>
                  <label className={styles.field} htmlFor="demo-medicine">
                    Medicine name
                    <input
                      autoComplete="off"
                      id="demo-medicine"
                      maxLength={100}
                      onChange={(event) => setMedicine(event.target.value)}
                      placeholder="Fictional medicine name"
                      required
                      value={medicine}
                    />
                  </label>
                  <label className={styles.field} htmlFor="demo-dosage">
                    Dosage
                    <input
                      id="demo-dosage"
                      maxLength={80}
                      onChange={(event) => setDosage(event.target.value)}
                      placeholder="Fictional dosage text"
                      required
                      value={dosage}
                    />
                  </label>
                  <label className={styles.field} htmlFor="demo-frequency">
                    Frequency
                    <select
                      id="demo-frequency"
                      onChange={(event) => setFrequency(event.target.value)}
                      required
                      value={frequency}
                    >
                      <option value="">Select a demo frequency</option>
                      <option value="Once daily · demo">Once daily · demo</option>
                      <option value="Twice daily · demo">Twice daily · demo</option>
                      <option value="As directed · demo">As directed · demo</option>
                    </select>
                  </label>
                  <label className={styles.field} htmlFor="demo-duration">
                    Duration (days)
                    <input
                      id="demo-duration"
                      max="365"
                      min="1"
                      onChange={(event) => setDurationDays(event.target.value)}
                      required
                      type="number"
                      value={durationDays}
                    />
                  </label>
                  <label className={styles.field} htmlFor="demo-quantity">
                    Total quantity (fictional units)
                    <input
                      id="demo-quantity"
                      max="1000"
                      min="1"
                      onChange={(event) => setQuantity(event.target.value)}
                      required
                      type="number"
                      value={quantity}
                    />
                  </label>
                  <label className={styles.field} htmlFor="demo-valid-until">
                    Demo valid through
                    <input
                      id="demo-valid-until"
                      onChange={(event) => setValidUntil(event.target.value)}
                      required
                      type="date"
                      value={validUntil}
                    />
                    <span className={styles.fieldHint}>
                      Illustrative date only. A past date can be used to
                      demonstrate Pharmacy expiry handling.
                    </span>
                  </label>
                  <label className={styles.field} htmlFor="demo-instructions">
                    Additional fictional instructions (optional)
                    <textarea
                      id="demo-instructions"
                      maxLength={500}
                      onChange={(event) => setInstructions(event.target.value)}
                      value={instructions}
                    />
                  </label>
                </div>
                {error ? (
                  <p className={styles.fieldError} role="alert">
                    {error}
                  </p>
                ) : null}
                <div className={styles.buttonRow}>
                  <button className={styles.primaryButton} type="submit">
                    Save draft · DEMO
                  </button>
                  <span aria-live="polite" className={styles.inlineStatus} role="status">
                    {message}
                  </span>
                </div>
              </form>
            </section>

            <section aria-labelledby="prescription-list-heading" className={styles.panel}>
              <p className={styles.eyebrow}>Local browser state</p>
              <h3 id="prescription-list-heading">Prescription lifecycle</h3>
              <p className={styles.panelDescription}>
                Draft → pending review → signed demo → discontinued or revoked.
                Transitions update only fictional local state.
              </p>
              {prescriptions.length ? (
                <ul className={styles.prescriptionList}>
                  {prescriptions.map((prescription) => {
                    const nextStatus = getNextStatus(prescription.status);
                    return (
                      <li className={styles.prescriptionCard} key={prescription.id}>
                        <div className={styles.prescriptionHeader}>
                          <div>
                            <p className={styles.eyebrow}>
                              {prescription.id} · {prescription.patientName}
                            </p>
                            <h4>{prescription.medicine}</h4>
                          </div>
                          <span className={styles.statusBadge}>
                            {getStatusLabel(prescription.status)}
                          </span>
                        </div>
                        <div className={styles.prescriptionMeta}>
                          <span>
                            Dosage: {prescription.dosage} · Frequency:{" "}
                            {prescription.frequency} · Duration:{" "}
                            {prescription.durationDays} days · Quantity:{" "}
                            {prescription.quantity} demo units · Valid through:{" "}
                            {prescription.validUntil}
                          </span>
                          {prescription.instructions ? (
                            <span>
                              Fictional instructions: {prescription.instructions}
                            </span>
                          ) : null}
                        </div>
                        <div aria-label="Demo prescription QR preview" className={styles.qrPreview}>
                          DEMO
                        </div>
                        <p className={styles.fieldHint}>
                          Non-scannable artwork. No prescription credential or
                          information is encoded.
                        </p>
                        <ol aria-label="Prescription demo status history" className={styles.timeline}>
                          {prescription.statusHistory.map((event, index) => (
                            <li
                              className={styles.historyItem}
                              key={`${event.status}-${event.updatedAt}-${index}`}
                            >
                              <strong>{getStatusLabel(event.status)}</strong>
                              <time dateTime={event.updatedAt}>
                                {event.updatedAt.slice(0, 10)}
                              </time>
                            </li>
                          ))}
                        </ol>
                        <div className={styles.prescriptionActions}>
                          {nextStatus ? (
                            <button
                              className={styles.secondaryButton}
                              onClick={() =>
                                transitionDoctorPrescription(
                                  prescription.id,
                                  nextStatus,
                                )
                              }
                              type="button"
                            >
                              {nextStatus === "pending-review"
                                ? "Submit for demo review"
                                : "Simulate digital signing · DEMO"}
                            </button>
                          ) : null}
                          {prescription.status !== "discontinued" &&
                          prescription.status !== "revoked-demo" ? (
                            <button
                              className={styles.dangerButton}
                              onClick={() =>
                                transitionDoctorPrescription(
                                  prescription.id,
                                  "discontinued",
                                )
                              }
                              type="button"
                            >
                              Discontinue · DEMO
                            </button>
                          ) : null}
                          {prescription.status === "signed-demo" ? (
                            <button
                              className={styles.dangerButton}
                              onClick={() =>
                                transitionDoctorPrescription(
                                  prescription.id,
                                  "revoked-demo",
                                )
                              }
                              type="button"
                            >
                              Revoke pharmacy availability · DEMO
                            </button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className={styles.emptyState} role="status">
                  <strong>No sample prescription drafts</strong>
                  <span>Create a fictional draft to exercise its status workflow.</span>
                </p>
              )}
            </section>

            <section aria-labelledby="extension-heading" className={styles.panel}>
              <p className={styles.eyebrow}>Long-term medicine demo</p>
              <h3 id="extension-heading">Treatment extension request</h3>
              <p className={styles.panelDescription}>
                This captures a fictional duration and reason only. It does not
                extend or recommend actual treatment.
              </p>
              {signedPrescriptions.length ? (
                <form className={styles.extensionForm} onSubmit={createExtension}>
                  <div className={styles.extensionRow}>
                    <label className={styles.field} htmlFor="extension-prescription">
                      Signed sample medicine
                      <select
                        id="extension-prescription"
                        onChange={(event) =>
                          setExtensionPrescriptionId(event.target.value)
                        }
                        required
                        value={extensionPrescriptionId}
                      >
                        <option value="">Select a demo prescription</option>
                        {signedPrescriptions.map((prescription) => (
                          <option key={prescription.id} value={prescription.id}>
                            {prescription.medicine} · {prescription.id}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={styles.field} htmlFor="extension-duration">
                      Requested duration (days)
                      <input
                        id="extension-duration"
                        max="365"
                        min="1"
                        onChange={(event) =>
                          setExtensionDurationDays(event.target.value)
                        }
                        required
                        type="number"
                        value={extensionDurationDays}
                      />
                    </label>
                    <button className={styles.primaryButton} type="submit">
                      Submit extension · DEMO
                    </button>
                  </div>
                  <label className={styles.field} htmlFor="extension-reason">
                    Fictional extension reason
                    <textarea
                      id="extension-reason"
                      maxLength={500}
                      onChange={(event) => setExtensionReason(event.target.value)}
                      required
                      value={extensionReason}
                    />
                  </label>
                </form>
              ) : (
                <p className={styles.emptyState}>
                  A signed demo prescription is needed to try an extension
                  request.
                </p>
              )}
              {extensions.length ? (
                <ul aria-label="Treatment extension demo requests" className={styles.noteList}>
                  {extensions.map((extension) => (
                    <li className={styles.statusCard} key={extension.id}>
                      <div className={styles.statusHeader}>
                        <strong>
                          {prescriptions.find(
                            (prescription) =>
                              prescription.id === extension.prescriptionId,
                          )?.medicine ?? "Sample medicine"}
                        </strong>
                        <span className={`${styles.statusBadge} ${styles.pendingStatus}`}>
                          Pending review · Demo
                        </span>
                      </div>
                      <span className={styles.panelDescription}>
                        Requested {extension.durationDays} days · {extension.reason}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {error ? (
                <p className={styles.fieldError} role="alert">
                  {error}
                </p>
              ) : null}
              <p aria-live="polite" className={styles.inlineStatus} role="status">
                {message}
              </p>
            </section>
          </>
        )}
      </div>
    </DoctorSectionLayout>
  );
}
