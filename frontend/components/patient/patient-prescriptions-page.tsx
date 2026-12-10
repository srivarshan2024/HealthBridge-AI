"use client";

import { useState } from "react";
import { DashboardIcon } from "./dashboard/dashboard-icon";
import { patientPrescriptions } from "./patient-demo-data";
import { PatientSectionLayout } from "./patient-section-layout";
import styles from "./patient-features.module.css";

const demoPattern = [
  "11100010111",
  "10101010101",
  "11100010111",
  "00011100010",
  "10100111001",
  "01111000110",
  "11001011000",
  "00110100111",
  "11100010101",
  "10101101010",
  "11100011101",
];

export function PatientPrescriptionsPage() {
  const [selectedId, setSelectedId] = useState(patientPrescriptions[0].id);
  const selectedPrescription =
    patientPrescriptions.find((item) => item.id === selectedId) ??
    patientPrescriptions[0];

  return (
    <PatientSectionLayout
      activeHref="/patient/prescriptions"
      title="Prescriptions"
    >
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Fictional medication summaries</p>
            <h2>Prescription details</h2>
            <p>
              Review sample-only information and a decorative QR-style
              placeholder.
            </p>
          </div>
          <span className={styles.demoBadge}>NOT A VALID PRESCRIPTION</span>
        </div>

        <div className={styles.twoColumnLayout}>
          <section aria-labelledby="prescription-list-heading" className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.eyebrow}>Demo list</p>
                <h3 id="prescription-list-heading">Sample prescriptions</h3>
              </div>
            </div>
            <ul className={styles.recordChoices}>
              {patientPrescriptions.map((prescription) => (
                <li key={prescription.id}>
                  <button
                    aria-pressed={selectedPrescription.id === prescription.id}
                    className={styles.recordChoice}
                    onClick={() => setSelectedId(prescription.id)}
                    type="button"
                  >
                    <span className={styles.recordIcon}>
                      <DashboardIcon name="prescriptions" />
                    </span>
                    <span className={styles.recordChoiceText}>
                      <strong>{prescription.name}</strong>
                      <small>{prescription.reference}</small>
                      <small>{prescription.date}</small>
                    </span>
                    <span className={styles.statusBadge}>
                      {prescription.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section
            aria-labelledby="prescription-detail-heading"
            className={styles.panel}
          >
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.eyebrow}>DEMO DETAIL VIEW</p>
                <h3 id="prescription-detail-heading">
                  {selectedPrescription.name}
                </h3>
              </div>
              <span className={styles.statusBadge}>
                {selectedPrescription.status}
              </span>
            </div>
            <dl className={styles.detailGrid}>
              <div>
                <dt>Fictional reference</dt>
                <dd>{selectedPrescription.reference}</dd>
              </div>
              <div>
                <dt>Sample date</dt>
                <dd>{selectedPrescription.date}</dd>
              </div>
              <div>
                <dt>Sample prescriber</dt>
                <dd>{selectedPrescription.prescriber}</dd>
              </div>
            </dl>
            <p className={styles.recordSummary}>
              {selectedPrescription.details}
            </p>
            <div className={styles.qrPanel}>
              <div
                aria-label="Decorative, non-scannable demo QR-style pattern. It is not encoded and is not a prescription credential."
                className={styles.demoQr}
                role="img"
              >
                <div className={styles.demoQrGrid}>
                  {demoPattern.flatMap((row, rowIndex) =>
                    row.split("").map((cell, columnIndex) => (
                      <span
                        className={cell === "1" ? styles.qrDarkCell : ""}
                        key={`${rowIndex}-${columnIndex}`}
                      />
                    )),
                  )}
                </div>
                <span className={styles.qrWatermark}>DEMO</span>
              </div>
              <div>
                <h4>QR-style demo representation</h4>
                <p>
                  This decorative pattern is not encoded, scannable, or usable
                  to identify, verify, or dispense a prescription.
                </p>
                <span className={styles.demoBadge}>SIMULATION ONLY</span>
              </div>
            </div>
          </section>
        </div>
      </section>
    </PatientSectionLayout>
  );
}
