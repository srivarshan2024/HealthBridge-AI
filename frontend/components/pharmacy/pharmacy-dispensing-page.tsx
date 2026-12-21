"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiPharmacyDispense, apiPharmacyLedger } from "@/lib/api";
import { PharmacyFeatureLayout } from "./pharmacy-feature-layout";
import styles from "./pharmacy-features.module.css";

export function PharmacyDispensingPage() {
  const [token, setToken] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ledgerQ = useQuery({ queryKey: ["pharmacy", "ledger"], queryFn: apiPharmacyLedger });

  async function onDispense(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const r = await apiPharmacyDispense({ qr_token: token.trim(), item_id: itemId.trim(), qty, idempotencyKey: crypto.randomUUID() });
      setMsg(`Dispensed ${r.qty_dispensed}, remaining ${r.remaining_qty}, status ${r.prescription_status}.`);
      void ledgerQ.refetch();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Dispense failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PharmacyFeatureLayout activeHref="/pharmacy/dispensing" eyebrow="Live dispensing" title="Dispense">
      <section className={styles.panel}>
        <form onSubmit={onDispense}>
          <label className={styles.field} htmlFor="dtok">QR token<input id="dtok" value={token} onChange={(e) => setToken(e.target.value)} required /></label>
          <label className={styles.field} htmlFor="diid">Item ID<input id="diid" value={itemId} onChange={(e) => setItemId(e.target.value)} required /></label>
          <label className={styles.field} htmlFor="dqty">Quantity<input id="dqty" type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} required /></label>
          {err ? <p className={styles.fieldError}>{err}</p> : null}
          {msg ? <p className={styles.inlineStatus}>{msg}</p> : null}
          <div className={styles.buttonRow}>
            <button className={styles.primaryButton} type="submit" disabled={busy}>{busy ? "Dispensing…" : "Dispense"}</button>
          </div>
        </form>
      </section>
      <section className={styles.panel} style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0 }}>Ledger</h3>
        {ledgerQ.isLoading ? <p>Loading…</p> : null}
        {ledgerQ.isError ? <p className={styles.fieldError}>{ledgerQ.error instanceof Error ? ledgerQ.error.message : "Failed"}</p> : null}
        {(ledgerQ.data?.items?.length ?? 0) === 0 && !ledgerQ.isLoading ? <p>No entries.</p> : null}
        <ul>
          {(ledgerQ.data?.items ?? []).map((e) => (
            <li key={e.ledger_id}>{e.qty} @ {new Date(e.dispensed_at).toLocaleString()} (item {e.item_id.slice(0, 8)}…)</li>
          ))}
        </ul>
      </section>
    </PharmacyFeatureLayout>
  );
}
