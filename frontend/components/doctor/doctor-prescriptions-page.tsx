"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiCreatePrescription, apiListPrescriptions, apiRevokePrescription, apiSignPrescription } from "@/lib/api";
import { DoctorSectionLayout } from "./doctor-section-layout";
import styles from "./doctor-features.module.css";

export function DoctorPrescriptionsPage() {
  const qc = useQueryClient();
  const [patientId, setPatientId] = useState("");
  const [drugCode, setDrugCode] = useState("");
  const [dose, setDose] = useState("");
  const [frequency, setFrequency] = useState("OD");
  const [days, setDays] = useState(7);
  const [refills, setRefills] = useState(0);

  const rxQ = useQuery({ queryKey: ["doctor", "prescriptions"], queryFn: apiListPrescriptions });

  const createMut = useMutation({
    mutationFn: () =>
      apiCreatePrescription({
        patient_id: patientId.trim(),
        course_type: "short_course",
        items: [{ drug_code: drugCode.trim(), dose: dose.trim(), frequency, days, refills_allowed: refills }],
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["doctor", "prescriptions"] }),
  });

  const signMut = useMutation({
    mutationFn: (id: string) => apiSignPrescription(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["doctor", "prescriptions"] }),
  });
  const revokeMut = useMutation({
    mutationFn: (id: string) => apiRevokePrescription(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["doctor", "prescriptions"] }),
  });

  return (
    <DoctorSectionLayout activeHref="/doctor/prescriptions" title="Prescriptions">
      <div className={styles.featurePage}>
        <section className={styles.panel}>
          <h3 style={{ marginTop: 0 }}>Create draft prescription</h3>
          <div className={styles.fieldGrid}>
            <label className={styles.field}>Patient UUID<input value={patientId} onChange={(e) => setPatientId(e.target.value)} /></label>
            <label className={styles.field}>Drug code<input value={drugCode} onChange={(e) => setDrugCode(e.target.value)} placeholder="e.g. MED-001" /></label>
            <label className={styles.field}>Dose<input value={dose} onChange={(e) => setDose(e.target.value)} placeholder="e.g. 500mg" /></label>
            <label className={styles.field}>Frequency (OD/BD/TDS/QID/HS)
              <select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                <option value="OD">OD</option><option value="BD">BD</option><option value="TDS">TDS</option><option value="QID">QID</option><option value="HS">HS</option>
              </select>
            </label>
            <label className={styles.field}>Days<input type="number" min={1} max={90} value={days} onChange={(e) => setDays(Number(e.target.value))} /></label>
            <label className={styles.field}>Refills allowed<input type="number" min={0} max={6} value={refills} onChange={(e) => setRefills(Number(e.target.value))} /></label>
          </div>
          {createMut.isError ? <p className={styles.fieldError}>{createMut.error instanceof Error ? createMut.error.message : "Failed"}</p> : null}
          <div className={styles.buttonRow}>
            <button type="button" className={styles.primaryButton} disabled={createMut.isPending} onClick={() => createMut.mutate()}>
              {createMut.isPending ? "Creating…" : "Create draft"}
            </button>
          </div>
        </section>

        <section className={styles.panel}>
          <h3 style={{ marginTop: 0 }}>Prescriptions (from API)</h3>
          {rxQ.isLoading ? <p>Loading…</p> : null}
          {rxQ.isError ? <p className={styles.fieldError}>{rxQ.error instanceof Error ? rxQ.error.message : "Failed"}</p> : null}
          <ul className={styles.noteList}>
            {(rxQ.data?.items ?? []).map((rx) => (
              <li className={styles.statusCard} key={rx.id}>
                <strong>{rx.status}</strong> — {rx.course_type} — patient {rx.patient_id.slice(0, 8)}… valid to {new Date(rx.valid_to).toLocaleString()}
                <div style={{ marginTop: 8 }}>
                  {rx.items.map((it) => (
                    <div key={it.id}>{it.drug_code} {it.dose} {it.frequency} days? (total {it.total_qty}, remaining {it.remaining_qty})</div>
                  ))}
                </div>
                <div className={styles.buttonRow} style={{ marginTop: 8 }}>
                  {rx.status === "draft" ? (
                    <button type="button" className={styles.secondaryButton} disabled={signMut.isPending} onClick={() => signMut.mutate(rx.id)}>Sign</button>
                  ) : null}
                  {(rx.status === "active" || rx.status === "partly_dispensed") ? (
                    <button type="button" className={styles.dangerButton} disabled={revokeMut.isPending} onClick={() => revokeMut.mutate(rx.id)}>Revoke</button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {(rxQ.data?.items?.length ?? 0) === 0 && !rxQ.isLoading ? <p className={styles.panelDescription}>No prescriptions.</p> : null}
        </section>
      </div>
    </DoctorSectionLayout>
  );
}
