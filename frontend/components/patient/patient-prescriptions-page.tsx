"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/lib/api";
import { DashboardIcon } from "./dashboard/dashboard-icon";
import { PatientSectionLayout } from "./patient-section-layout";
import styles from "./patient-features.module.css";

type PrescriptionApi = { id: string; status: string; valid_to: string; qr_token: string | null; items: Array<{ drug_code: string; dose: string; frequency: string; total_qty: number; remaining_qty: number }> };

const demoPattern = ["11100010111","10101010101","11100010111","00011100010","10100111001","01111000110","11001011000","00110100111","11100010101","10101101010","11100011101"];

export function PatientPrescriptionsPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ["prescriptions"], queryFn: () => apiRequest<{ items: PrescriptionApi[] }>("/api/v1/prescriptions") });
  const prescriptions = data?.items ?? [];
  const [selectedId, setSelectedId] = useState<string>("");
  const selected = prescriptions.find((p) => p.id === selectedId) ?? prescriptions[0];
  const first = selected?.items?.[0];

  return (
    <PatientSectionLayout activeHref="/patient/prescriptions" title="Prescriptions">
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div><p className={styles.eyebrow}>Prescriptions</p><h2>Prescription details</h2><p>View your prescriptions from the backend. QR token is shown only for signed/active prescriptions.</p></div>
          <button type="button" onClick={() => void refetch()} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">Refresh</button>
        </div>

        {isLoading ? <p className={styles.emptyState} role="status">Loading prescriptions...</p> : isError ? <div className={styles.panel} role="alert"><p>{error instanceof Error ? error.message : "Failed to load prescriptions."}</p></div> : (
          <div className={styles.twoColumnLayout}>
            <section aria-labelledby="prescription-list-heading" className={styles.panel}>
              <div className={styles.panelHeader}><div><p className={styles.eyebrow}>Your prescriptions</p><h3 id="prescription-list-heading">List</h3></div><span className={styles.countBadge}>{prescriptions.length}</span></div>
              {prescriptions.length ? (
                <ul className={styles.recordChoices}>
                  {prescriptions.map((p) => (
                    <li key={p.id}>
                      <button aria-pressed={selected?.id === p.id} className={styles.recordChoice} onClick={() => setSelectedId(p.id)} type="button">
                        <span className={styles.recordIcon}><DashboardIcon name="prescriptions" /></span>
                        <span className={styles.recordChoiceText}><strong>{p.items[0]?.drug_code ?? "Prescription"}</strong><small>{p.id.slice(0, 8)}…</small><small>Valid to {p.valid_to.slice(0,10)}</small></span>
                        <span className={styles.statusBadge}>{p.status}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className={styles.emptyState} role="status">No prescriptions found.</p>}
            </section>

            <section aria-labelledby="prescription-detail-heading" className={styles.panel}>
              <div className={styles.panelHeader}><div><p className={styles.eyebrow}>Detail</p><h3 id="prescription-detail-heading">{selected ? (first?.drug_code ?? "Prescription") : "Select a prescription"}</h3></div>{selected ? <span className={styles.statusBadge}>{selected.status}</span> : null}</div>
              {selected ? (
                <>
                  <dl className={styles.detailGrid}>
                    <div><dt>Prescription ID</dt><dd>{selected.id}</dd></div>
                    <div><dt>Valid until</dt><dd>{selected.valid_to.slice(0,10)}</dd></div>
                    <div><dt>Dosage / Frequency</dt><dd>{first ? `${first.dose} / ${first.frequency}` : "-"}</dd></div>
                    <div><dt>Quantity</dt><dd>{first ? `${first.remaining_qty} / ${first.total_qty} remaining` : "-"}</dd></div>
                  </dl>
                  <div className={styles.qrPanel}>
                    <div aria-label="QR token representation" className={styles.demoQr} role="img">
                      <div className={styles.demoQrGrid}>{demoPattern.flatMap((row, rowIndex) => row.split("").map((cell, columnIndex) => (<span className={cell === "1" ? styles.qrDarkCell : ""} key={`${rowIndex}-${columnIndex}`} />)))}</div>
                      <span className={styles.qrWatermark}>{selected.qr_token ? "QR" : "N/A"}</span>
                    </div>
                    <div>
                      <h4>QR token</h4>
                      <p style={{ wordBreak: "break-all", fontSize: 12 }}>{selected.qr_token ?? "No QR token (prescription not signed/active)."}</p>
                      {selected.qr_token ? <span className={styles.demoBadge}>Use at pharmacy verify</span> : null}
                    </div>
                  </div>
                </>
              ) : <p className={styles.emptyState}>Select a prescription to view details.</p>}
            </section>
          </div>
        )}
      </section>
    </PatientSectionLayout>
  );
}
