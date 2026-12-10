"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  hasActivePrescriptionDemoConsent,
  useHealthBridgeDemo,
} from "../patient/patient-demo-context";
import { PharmacyFeatureLayout } from "./pharmacy-feature-layout";
import { PharmacyConfirmationDialog } from "./pharmacy-confirmation-dialog";
import {
  formatDemoQuantity,
  formatPharmacyCode,
  getDispensedQuantity,
  getPharmacyPrescriptionStatus,
  pharmacyStatusLabel,
} from "./pharmacy-demo-utils";
import styles from "./pharmacy-features.module.css";

export function PharmacyDispensingPage() {
  const { state, isReady, recordPharmacyDispensing } = useHealthBridgeDemo();
  const [prescriptionId, setPrescriptionId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [confirmed, setConfirmed] = useState(false);
  const [completionDialogOpen, setCompletionDialogOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const ledgerHeadingRef = useRef<HTMLHeadingElement>(null);

  const eligiblePrescriptions = useMemo(
    () =>
      state.doctorPrescriptions.filter(
        (prescription) =>
          getPharmacyPrescriptionStatus(prescription, state.consents) ===
            "available" &&
          getDispensedQuantity(
            prescription.id,
            state.pharmacyTransactions,
          ) < prescription.quantity,
      ),
    [state.consents, state.doctorPrescriptions, state.pharmacyTransactions],
  );
  const selectedPrescription = eligiblePrescriptions.find(
    (prescription) => prescription.id === prescriptionId,
  );
  const dispensed = selectedPrescription
    ? getDispensedQuantity(
        selectedPrescription.id,
        state.pharmacyTransactions,
      )
    : 0;
  const remaining = selectedPrescription
    ? selectedPrescription.quantity - dispensed
    : 0;
  const parsedQuantity = Number(quantity);
  const isCompleteDemoDispense =
    Boolean(selectedPrescription) &&
    Number.isInteger(parsedQuantity) &&
    parsedQuantity === remaining;

  function recordDispense(requestedQuantity: number, complete: boolean) {
    if (!selectedPrescription) {
      setError("Select an eligible signed Doctor demo prescription.");
      return;
    }
    const transactionId = recordPharmacyDispensing(
      selectedPrescription.id,
      requestedQuantity,
    );
    if (!transactionId) {
      setError(
        "The demo transaction was blocked. Recheck consent, signature status, validity date, and remaining quantity.",
      );
      return;
    }
    setQuantity("1");
    setConfirmed(false);
    setMessage(
      `${formatDemoQuantity(requestedQuantity)} recorded as ${complete ? "a complete" : "a partial"} demo dispense (${transactionId}).`,
    );
    if (complete) {
      window.setTimeout(() => ledgerHeadingRef.current?.focus(), 0);
    }
  }

  function submitDispense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!selectedPrescription) {
      setError("Select an eligible signed Doctor demo prescription.");
      return;
    }
    if (!confirmed) {
      setError("Confirm that this is a fictional demo transaction.");
      return;
    }
    const requestedQuantity = Number(quantity);
    if (
      !Number.isInteger(requestedQuantity) ||
      requestedQuantity < 1 ||
      requestedQuantity > remaining
    ) {
      setError(`Enter a whole number from 1 to ${remaining} demo units.`);
      return;
    }
    if (requestedQuantity === remaining) {
      setCompletionDialogOpen(true);
    } else {
      recordDispense(requestedQuantity, false);
    }
  }

  const prescriptionsById = new Map(
    state.doctorPrescriptions.map((prescription) => [
      prescription.id,
      prescription,
    ]),
  );

  return (
    <PharmacyFeatureLayout
      activeHref="/pharmacy/dispensing"
      eyebrow="Demo partial/full dispense and ledger"
      title="Dispensing workspace"
    >
      <section aria-labelledby="dispense-entry-heading" className={styles.panel}>
        <p className={styles.eyebrow}>Local transaction · DEMO only</p>
        <h3 id="dispense-entry-heading">Record a fictional dispense</h3>
        <p className={styles.panelDescription}>
          Only Doctor demo prescriptions marked signed, in-date, and shared
          under active Patient demo consent can be selected. Quantity is
          checked against the mock total and previous local transactions.
        </p>
        {!isReady ? (
          <p className={styles.notice} role="status">
            Loading shared demo data.
          </p>
        ) : eligiblePrescriptions.length ? (
          <form onSubmit={submitDispense}>
            <div className={styles.dispenseForm}>
              <label className={styles.field} htmlFor="dispense-prescription">
                Eligible demo prescription
                <select
                  id="dispense-prescription"
                  onChange={(event) => {
                    setPrescriptionId(event.target.value);
                    setQuantity("1");
                    setConfirmed(false);
                    setError("");
                    setMessage("");
                  }}
                  required
                  value={prescriptionId}
                >
                  <option value="">Select a signed demo record</option>
                  {eligiblePrescriptions.map((prescription) => (
                    <option key={prescription.id} value={prescription.id}>
                      {formatPharmacyCode(prescription.id)} · {prescription.medicine}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.field} htmlFor="dispense-quantity">
                Fictional quantity to dispense
                <input
                  id="dispense-quantity"
                  max={remaining || undefined}
                  min="1"
                  onChange={(event) => {
                    setQuantity(event.target.value);
                    setConfirmed(false);
                    setError("");
                  }}
                  required
                  type="number"
                  value={quantity}
                />
                <span className={styles.fieldHint}>
                  {selectedPrescription
                    ? `${remaining} of ${selectedPrescription.quantity} demo units remain.`
                    : "Choose a record to see the remaining mock quantity."}
                </span>
              </label>
            </div>
            {selectedPrescription ? (
              <p className={styles.notice}>
                {selectedPrescription.patientName} · {selectedPrescription.medicine} ·
                {" "}Status: {pharmacyStatusLabel(
                  getPharmacyPrescriptionStatus(
                    selectedPrescription,
                    state.consents,
                  ),
                )}
              </p>
            ) : null}
            <label className={styles.confirmCheck} htmlFor="confirm-demo-dispense">
              <input
                checked={confirmed}
                id="confirm-demo-dispense"
                onChange={(event) => setConfirmed(event.target.checked)}
                required
                type="checkbox"
              />
              <span>
                I confirm this is a fictional demo entry and does not dispense
                real medicine or update inventory.
              </span>
            </label>
            {error ? (
              <p className={styles.fieldError} role="alert">
                {error}
              </p>
            ) : null}
            <div className={styles.buttonRow}>
              <button
                className={styles.primaryButton}
                disabled={!selectedPrescription || !confirmed}
                type="submit"
              >
                {isCompleteDemoDispense
                  ? "Confirm complete demo dispense"
                  : "Record partial demo dispense"}
              </button>
            </div>
          </form>
        ) : (
          <div className={styles.emptyState} role="status">
            <strong>No eligible prescriptions to dispense.</strong>
            <span>
              A Doctor demo prescription must be signed, not expired/revoked,
              and covered by active Patient demo consent with prescription
              sharing scope.
            </span>
            <Link className={styles.textButton} href="/pharmacy/verification">
              Check a demo prescription
            </Link>
            <Link className={styles.textButton} href="/doctor/prescriptions">
              Open Doctor prescription demo
            </Link>
          </div>
        )}
      </section>

      <section aria-labelledby="dispensing-ledger-heading" className={styles.panel}>
        <p className={styles.eyebrow}>Browser-local demo state</p>
        <h3
          id="dispensing-ledger-heading"
          ref={ledgerHeadingRef}
          tabIndex={-1}
        >
          Dispensing history ledger
        </h3>
        <p className={styles.panelDescription}>
          Transactions are fictional entries in shared local storage, not
          attributable, audited, or sent to a service.
        </p>
        {state.pharmacyTransactions.length ? (
          <ol aria-label="Fictional dispensing transaction ledger" className={styles.ledgerList}>
            {state.pharmacyTransactions.map((transaction) => {
              const prescription = prescriptionsById.get(
                transaction.prescriptionId,
              );
              const canShowDetails =
                prescription !== undefined &&
                hasActivePrescriptionDemoConsent(
                  state.consents,
                  prescription.patientId,
                  prescription.doctorId,
                );
              return (
                <li className={styles.ledgerItem} key={transaction.id}>
                  <div className={styles.ledgerContent}>
                    <div className={styles.ledgerHeader}>
                      <div>
                        <h3>
                          {transaction.kind === "complete-demo"
                            ? "Complete dispense · DEMO"
                            : "Partial dispense · DEMO"}
                        </h3>
                        <p>
                          {canShowDetails
                            ? `${formatPharmacyCode(transaction.prescriptionId)} · ${transaction.medicine}`
                            : "Prescription details hidden; consent is not active."}
                        </p>
                      </div>
                      <span className={styles.statusBadge}>Local only</span>
                    </div>
                    <div className={styles.ledgerMeta}>
                      <span>Transaction: {transaction.id}</span>
                      <span>Quantity: {formatDemoQuantity(transaction.quantity)}</span>
                      <span>Remaining after: {transaction.remainingAfter}</span>
                      <time dateTime={transaction.occurredAt}>
                        Demo time: {transaction.occurredAt.slice(0, 10)}
                      </time>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className={styles.emptyState} role="status">
            <strong>No demo dispensing transactions yet.</strong>
            <span>
              Signed, eligible records and future local demo actions will be
              listed here.
            </span>
          </div>
        )}
        {message ? (
          <p aria-live="polite" className={styles.inlineStatus} role="status">
            {message}
          </p>
        ) : null}
      </section>
      <PharmacyConfirmationDialog
        onCancel={() => setCompletionDialogOpen(false)}
        onConfirm={() => {
          setCompletionDialogOpen(false);
          if (selectedPrescription && isCompleteDemoDispense) {
            recordDispense(remaining, true);
          }
        }}
        open={completionDialogOpen}
        quantity={remaining}
      />
    </PharmacyFeatureLayout>
  );
}
