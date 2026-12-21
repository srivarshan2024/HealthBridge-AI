"use client";

import { useState } from "react";
import { apiPharmacyVerify } from "@/lib/api";
import { PharmacyFeatureLayout } from "./pharmacy-feature-layout";
import styles from "./pharmacy-features.module.css";

export function PharmacyVerificationPage() {
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof apiPharmacyVerify>> | null>(null);

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const r = await apiPharmacyVerify(token.trim());
      setResult(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PharmacyFeatureLayout activeHref="/pharmacy/verification" eyebrow="Live verification" title="Verify prescription">
      <section className={styles.panel}>
        <form onSubmit={onVerify}>
          <label className={styles.field} htmlFor="vtoken">
            QR / prescription token
            <input id="vtoken" value={token} onChange={(e) => setToken(e.target.value)} required />
          </label>
          {error ? <p className={styles.fieldError}>{error}</p> : null}
          <div className={styles.buttonRow}>
            <button className={styles.primaryButton} type="submit" disabled={loading}>
              {loading ? "Verifying…" : "Verify"}
            </button>
          </div>
        </form>
        {result ? (
          <div style={{ marginTop: 16 }}>
            <p><strong>Valid:</strong> {String(result.valid)} {result.reason ? `(${result.reason})` : ""}</p>
            {result.prescription_id ? <p>Prescription ID: {result.prescription_id}</p> : null}
            {result.status ? <p>Status: {result.status}</p> : null}
            {result.valid_to ? <p>Valid to: {new Date(result.valid_to).toLocaleString()}</p> : null}
            {result.items?.length ? (
              <ul>
                {result.items.map((it) => (
                  <li key={it.id}><code>{it.id}</code> — {it.drug_code} {it.dose} {it.frequency}, remaining {it.remaining_qty}/{it.total_qty}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>
    </PharmacyFeatureLayout>
  );
}
