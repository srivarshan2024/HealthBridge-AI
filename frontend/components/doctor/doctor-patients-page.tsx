"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiListConsents, apiRequestConsent } from "@/lib/api";
import { DoctorSectionLayout } from "./doctor-section-layout";
import styles from "./doctor-features.module.css";

export function DoctorPatientsPage() {
  const qc = useQueryClient();
  const [patientId, setPatientId] = useState("");
  const [scope, setScope] = useState("records:read");
  const [purpose, setPurpose] = useState("Clinical review");
  const [durationHours, setDurationHours] = useState(24);
  const [lookupAbha, setLookupAbha] = useState("");
  const [lookupResult, setLookupResult] = useState<string | null>(null);

  const consentsQ = useQuery({ queryKey: ["doctor", "consents"], queryFn: apiListConsents });

  const requestMut = useMutation({
    mutationFn: () => apiRequestConsent({ patient_id: patientId.trim(), scope: scope.trim(), purpose: purpose.trim(), duration_hours: durationHours }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["doctor", "consents"] });
    },
  });

  const myConsents = useMemo(() => consentsQ.data?.items ?? [], [consentsQ.data]);

  async function handleLookup() {
    setLookupResult(null);
    try {
      const { apiLookupPatientByAbha } = await import("@/lib/api");
      const r = await apiLookupPatientByAbha(lookupAbha.trim());
      setLookupResult(`Patient: ${r.name_initials} (${r.abha_masked}), id: ${r.patient_id}`);
      setPatientId(r.patient_id);
    } catch (e) {
      setLookupResult(e instanceof Error ? e.message : "Lookup failed");
    }
  }

  return (
    <DoctorSectionLayout activeHref="/doctor/patients" title="Patients and access">
      <div className={styles.featurePage}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Patient access workspace</p>
            <h2>Consent requests (live)</h2>
            <p>Look up a patient by ABHA (server-side) or enter a patient UUID, then request consent.</p>
          </div>
        </div>

        <section className={styles.panel}>
          <h3 style={{ marginTop: 0 }}>Find patient by ABHA</h3>
          <div className={styles.fieldGrid}>
            <label className={styles.field} htmlFor="abha-lookup">
              ABHA number
              <input id="abha-lookup" value={lookupAbha} onChange={(e) => setLookupAbha(e.target.value)} placeholder="14–20 chars" />
            </label>
          </div>
          <div className={styles.buttonRow}>
            <button type="button" className={styles.primaryButton} onClick={() => void handleLookup()}>
              Lookup
            </button>
          </div>
          {lookupResult ? <p className={styles.panelDescription}>{lookupResult}</p> : null}
        </section>

        <section className={styles.panel}>
          <h3 style={{ marginTop: 0 }}>Request consent</h3>
          <div className={styles.fieldGrid}>
            <label className={styles.field} htmlFor="pid">
              Patient UUID
              <input id="pid" value={patientId} onChange={(e) => setPatientId(e.target.value)} placeholder="UUID" required />
            </label>
            <label className={styles.field} htmlFor="scope">
              Scope
              <input id="scope" value={scope} onChange={(e) => setScope(e.target.value)} required />
            </label>
            <label className={styles.field} htmlFor="purpose">
              Purpose
              <input id="purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} required />
            </label>
            <label className={styles.field} htmlFor="dur">
              Duration (hours, 1–168)
              <input id="dur" type="number" min={1} max={168} value={durationHours} onChange={(e) => setDurationHours(Number(e.target.value))} required />
            </label>
          </div>
          {requestMut.isError ? <p className={styles.fieldError}>{requestMut.error instanceof Error ? requestMut.error.message : "Request failed"}</p> : null}
          <div className={styles.buttonRow}>
            <button type="button" className={styles.primaryButton} disabled={requestMut.isPending || !patientId.trim()} onClick={() => requestMut.mutate()}>
              {requestMut.isPending ? "Sending…" : "Send consent request"}
            </button>
          </div>
        </section>

        <section className={styles.panel}>
          <h3 style={{ marginTop: 0 }}>My consent requests (from API)</h3>
          {consentsQ.isLoading ? <p>Loading…</p> : null}
          {consentsQ.isError ? <p className={styles.fieldError}>{consentsQ.error instanceof Error ? consentsQ.error.message : "Failed to load"}</p> : null}
          {!consentsQ.isLoading && myConsents.length === 0 ? <p className={styles.panelDescription}>No consents found.</p> : null}
          <ul className={styles.noteList}>
            {myConsents.slice(0, 20).map((c) => (
              <li className={styles.statusCard} key={c.id}>
                <strong>{c.status}</strong> — patient {c.patient_id.slice(0, 8)}… scope: {c.scope} (valid to {new Date(c.valid_to).toLocaleString()})
              </li>
            ))}
          </ul>
        </section>
      </div>
    </DoctorSectionLayout>
  );
}
