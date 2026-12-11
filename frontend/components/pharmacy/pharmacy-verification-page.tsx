"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { pushVerifyQrToken } from "@/lib/backend-sync";
import { useHealthBridgeDemo } from "../patient/patient-demo-context";
import { PharmacyFeatureLayout } from "./pharmacy-feature-layout";
import {
  findPrescriptionByDemoCode,
  formatDemoQuantity,
  formatPharmacyCode,
  getDispensedQuantity,
  getPharmacyPrescriptionStatus,
  pharmacyStatusLabel,
} from "./pharmacy-demo-utils";
import styles from "./pharmacy-features.module.css";

export function PharmacyVerificationPage() {
  const { state, isReady } = useHealthBridgeDemo();
  const [code, setCode] = useState("");
  const [scannerPrescriptionId, setScannerPrescriptionId] = useState("");
  const [resultId, setResultId] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState("");
  const [liveVerifyMessage, setLiveVerifyMessage] = useState("");
  const result = state.doctorPrescriptions.find(
    (prescription) => prescription.id === resultId,
  );
  const resultStatus = result
    ? getPharmacyPrescriptionStatus(result, state.consents)
    : null;
  const resultIsConsentBlocked = resultStatus === "consent-required";

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLiveVerifyMessage("");
    const trimmed = code.trim();
    if (trimmed.startsWith("hbqr_") || trimmed.startsWith("demo-qr-")) {
      try {
        const res = await pushVerifyQrToken(trimmed);
        if (!res.valid) {
          setResultId(null);
          setLookupError(`Server verification failed: ${res.reason ?? "INVALID"}`);
        } else {
          setLookupError("");
          setLiveVerifyMessage(
            `Verified by server: prescription ${res.prescription_id} (${res.status}), ${res.items.length} dispensable item(s).`,
          );
        }
        return;
      } catch (err) {
        setLookupError(err instanceof Error ? err.message : "Server verification error");
        return;
      }
    }
    const prescription = findPrescriptionByDemoCode(
      code,
      state.doctorPrescriptions,
    );
    setLookupError("");
    if (!prescription) {
      setResultId(null);
      setLookupError(
        "No prescription matched that code. Enter an hbqr_... / demo-qr-... token or a demo code.",
      );
      return;
    }
    setResultId(prescription.id);
  }

  function simulateScan() {
    if (!scannerPrescriptionId) {
      setLookupError("Choose a fictional demo record before simulating a scan.");
      return;
    }
    setLookupError("");
    setCode(formatPharmacyCode(scannerPrescriptionId));
    setResultId(scannerPrescriptionId);
  }

  return (
    <PharmacyFeatureLayout
      activeHref="/pharmacy/verification"
      eyebrow="Manual lookup and simulated scanner"
      title="Prescription verification demo"
    >
      <section aria-labelledby="scan-demo-heading" className={styles.panel}>
        <p className={styles.eyebrow}>QR scan interface · simulated</p>
        <h3 id="scan-demo-heading">Try the sample scanner</h3>
        <p className={styles.panelDescription}>
          Camera access is not requested and no QR image is decoded. Select a
          fictional Doctor record to simulate a scanner result.
        </p>
        <div className={styles.scannerLayout}>
          <div
            aria-label="Decorative scanner frame; camera is not active"
            className={styles.scannerFrame}
          >
            <div>
              <span aria-hidden="true" className={styles.scannerMark}>
                DEMO
              </span>
              <strong>Camera inactive</strong>
              <span>
                This frame is illustrative only. It cannot read the
                non-scannable artwork shown in the Doctor portal.
              </span>
            </div>
          </div>
          <div>
            {state.doctorPrescriptions.length ? (
              <>
                <label className={styles.field} htmlFor="scanner-record">
                  Fictional prescription sample
                  <select
                    className={styles.scannerSelect}
                    id="scanner-record"
                    onChange={(event) => {
                      setScannerPrescriptionId(event.target.value);
                      setLookupError("");
                    }}
                    value={scannerPrescriptionId}
                  >
                    <option value="">Select a Doctor demo record</option>
                    {state.doctorPrescriptions.map((prescription) => (
                      <option key={prescription.id} value={prescription.id}>
                        {formatPharmacyCode(prescription.id)} · {prescription.status}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className={styles.primaryButton}
                  onClick={simulateScan}
                  type="button"
                >
                  Simulate camera scan · DEMO
                </button>
              </>
            ) : (
              <div className={styles.emptyState} role="status">
                <strong>No Doctor prescriptions are linked yet.</strong>
                <span>
                  Create a fictional prescription in the Doctor workspace, then
                  approve the requested demo sharing scope in the Patient
                  portal.
                </span>
                <Link className={styles.textButton} href="/doctor/prescriptions">
                  Open Doctor prescription demo
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="manual-code-heading" className={styles.panel}>
        <p className={styles.eyebrow}>Code lookup · demo</p>
        <h3 id="manual-code-heading">Enter a demo prescription code</h3>
        <p className={styles.panelDescription}>
          Use the fictional code displayed in the Pharmacy queue. Only local
          shared demo state is searched; no backend verification occurs.
        </p>
        <form onSubmit={submitCode}>
          <div className={styles.fieldGrid}>
            <label className={styles.field} htmlFor="prescription-code">
              Prescription demo code
              <input
                autoComplete="off"
                id="prescription-code"
                maxLength={160}
                onChange={(event) => setCode(event.target.value)}
                placeholder="RX-DEMO-prescription-demo-1"
                required
                value={code}
              />
              <span className={styles.fieldHint}>
                The Doctor prescription ID is also accepted as a demo lookup
                code.
              </span>
            </label>
          </div>
          <div className={styles.buttonRow}>
            <button className={styles.primaryButton} type="submit">
              Look up code · DEMO
            </button>
            <span aria-live="polite" className={styles.inlineStatus} role="status">
              {isReady ? "Local demo data is ready." : "Loading local demo data…"}
            </span>
          </div>
          {lookupError ? (
            <p className={styles.fieldError} role="alert">
              {lookupError}
            </p>
          ) : null}
        </form>
      </section>

      {result ? (
        <section
          aria-live="polite"
          aria-labelledby="verification-result-heading"
          className={`${styles.resultPanel} ${resultStatus ? styles[resultStatus === "consent-required" ? "consentRequired" : resultStatus === "not-signed" ? "notSigned" : resultStatus] : ""}`}
          role="status"
        >
          <div className={styles.queueHeader}>
            <div>
              <p className={styles.eyebrow}>Simulated lookup result</p>
              <h3 id="verification-result-heading">
                {resultStatus === "available"
                  ? "Demo record is eligible for the mock workflow"
                  : resultStatus === "expired"
                    ? "Expired prescription · demo error"
                    : resultStatus === "revoked"
                      ? "Revoked prescription · demo error"
                      : resultStatus === "not-signed"
                        ? "Prescription is not signed"
                        : "Patient demo consent required"}
              </h3>
            </div>
            {resultStatus ? (
              <span className={styles.statusBadge}>
                {pharmacyStatusLabel(resultStatus)}
              </span>
            ) : null}
          </div>
          {resultIsConsentBlocked ? (
            <p>
              The linked Patient demo has no active, unexpired prescription
              sharing consent for this Doctor. Details are withheld.
            </p>
          ) : (
            <>
              <p>
                This outcome is calculated from local demo status only. It is
                not a prescription validation, authorization, or dispensing
                approval.
              </p>
              <dl className={styles.resultDetails}>
                <div>
                  <dt>Demo code</dt>
                  <dd>{formatPharmacyCode(result.id)}</dd>
                </div>
                <div>
                  <dt>Fictional patient</dt>
                  <dd>{result.patientName}</dd>
                </div>
                <div>
                  <dt>Medicine</dt>
                  <dd>{result.medicine}</dd>
                </div>
                <div>
                  <dt>Doctor lifecycle state</dt>
                  <dd>{result.status}</dd>
                </div>
                <div>
                  <dt>Demo validity date</dt>
                  <dd>{result.validUntil}</dd>
                </div>
                <div>
                  <dt>Quantity remaining</dt>
                  <dd>
                    {Math.max(
                      0,
                      result.quantity -
                        getDispensedQuantity(
                          result.id,
                          state.pharmacyTransactions,
                        ),
                    )}{" "}
                    of {formatDemoQuantity(result.quantity)}
                  </dd>
                </div>
              </dl>
              {resultStatus === "expired" || resultStatus === "revoked" ? (
                <p className={styles.errorPanel}>
                  No dispensing action is available for this expired, revoked,
                  or discontinued demo record.
                </p>
              ) : null}
            </>
          )}
        </section>
      ) : null}
    </PharmacyFeatureLayout>
  );
}
