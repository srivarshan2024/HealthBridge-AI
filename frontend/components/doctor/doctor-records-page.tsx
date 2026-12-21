"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGetRecords } from "@/lib/api";
import { DoctorSectionLayout } from "./doctor-section-layout";
import styles from "./doctor-features.module.css";

export function DoctorRecordsPage({ patientId }: { patientId?: string }) {
  const [pid, setPid] = useState(patientId ?? "");
  const recordsQ = useQuery({
    queryKey: ["doctor", "records", pid],
    queryFn: () => apiGetRecords(pid.trim()),
    enabled: pid.trim().length > 0,
  });

  return (
    <DoctorSectionLayout activeHref="/doctor/records" title="Health records">
      <div className={styles.featurePage}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Records (live)</p>
            <h2>Patient records</h2>
            <p>Enter a patient UUID. Access is enforced by backend consent rules.</p>
          </div>
        </div>
        <section className={styles.panel}>
          <label className={styles.field} htmlFor="rec-pid">
            Patient UUID
            <input id="rec-pid" value={pid} onChange={(e) => setPid(e.target.value)} placeholder="UUID" />
          </label>
          {recordsQ.isError ? (
            <p className={styles.fieldError} role="alert">
              {recordsQ.error instanceof Error ? recordsQ.error.message : "Failed to load records"}
            </p>
          ) : null}
          {recordsQ.isLoading && pid.trim() ? <p>Loading records…</p> : null}
          {!pid.trim() ? <p className={styles.panelDescription}>Enter a patient UUID to load records.</p> : null}
          {recordsQ.data?.items?.length ? (
            <ul className={styles.noteList}>
              {recordsQ.data.items.map((r, idx) => (
                <li className={styles.statusCard} key={r.id ?? idx}>
                  <strong>{r.type}</strong> — {r.status} ({r.source})<br />
                  <small>{r.created_at ?? "—"}</small>
                  <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, marginTop: 8 }}>{JSON.stringify(r.fhir_resource, null, 2)}</pre>
                </li>
              ))}
            </ul>
          ) : null}
          {pid.trim() && !recordsQ.isLoading && recordsQ.data && recordsQ.data.items.length === 0 ? (
            <p className={styles.panelDescription}>No records returned.</p>
          ) : null}
        </section>
      </div>
    </DoctorSectionLayout>
  );
}
