"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiPharmacyDispense, apiPharmacyLedger, apiPharmacyVerify } from "@/lib/api";
import { DashboardSidebar } from "../../dashboard/dashboard-sidebar";
import { DashboardIcon } from "../../patient/dashboard/dashboard-icon";
import sharedStyles from "../../patient/dashboard/patient-dashboard.module.css";
import { pharmacyNavigationGroups } from "../pharmacy-navigation";
import styles from "./pharmacy-dashboard.module.css";

export function PharmacyDashboard() {
  const qc = useQueryClient();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [qrToken, setQrToken] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState(1);

  const ledgerQ = useQuery({ queryKey: ["pharmacy", "ledger"], queryFn: apiPharmacyLedger });
  const verifyMut = useMutation({ mutationFn: (t: string) => apiPharmacyVerify(t) });
  const dispenseMut = useMutation({
    mutationFn: () =>
      apiPharmacyDispense({
        qr_token: qrToken.trim(),
        item_id: itemId.trim(),
        qty,
        idempotencyKey: crypto.randomUUID(),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["pharmacy", "ledger"] }),
  });

  const ledgerItems = ledgerQ.data?.items ?? [];

  const verify = verifyMut.data;
  const dispense = dispenseMut.data;

  return (
    <div className={`${sharedStyles.dashboard} ${styles.pharmacyDashboard}`}>
      {mobileNavigationOpen ? (
        <button aria-label="Close navigation" className={sharedStyles.mobileOverlay} onClick={() => setMobileNavigationOpen(false)} type="button" />
      ) : null}
      <DashboardSidebar
        activeHref="/pharmacy/dashboard"
        brandHref="/pharmacy/dashboard"
        groups={pharmacyNavigationGroups}
        isOpen={mobileNavigationOpen}
        onNavigate={() => setMobileNavigationOpen(false)}
        sidebarId="pharmacy-sidebar"
        workspace="Pharmacy"
      />
      <div className={sharedStyles.dashboardMain}>
        <header className={sharedStyles.topbar}>
          <div className={sharedStyles.topbarTitle}>
            <button
              aria-controls="pharmacy-sidebar"
              aria-expanded={mobileNavigationOpen}
              aria-label={mobileNavigationOpen ? "Close menu" : "Open menu"}
              className={sharedStyles.mobileMenuButton}
              onClick={() => setMobileNavigationOpen((o) => !o)}
              type="button"
            >
              <DashboardIcon name={mobileNavigationOpen ? "close" : "menu"} />
            </button>
            <div>
              <p className={sharedStyles.topbarEyebrow}>Pharmacy workspace</p>
              <h1>Overview</h1>
            </div>
          </div>
          <div className={sharedStyles.topbarActions}>
            <Link className={sharedStyles.profileButton} href="/pharmacy/profile">
              <span aria-hidden="true" className={`${sharedStyles.profileAvatar} ${styles.pharmacyAvatar}`}>RX</span>
              <span className={sharedStyles.profileName}>Pharmacy</span>
            </Link>
          </div>
        </header>
        <main className={sharedStyles.content}>
          <div className={sharedStyles.demoNotice} role="note">
            <DashboardIcon name="shield" />
            <span>
              <strong>Live pharmacy tools</strong>
              <span>Verify QR tokens, dispense with idempotency, and review ledger from the backend.</span>
            </span>
          </div>

          <section className={`${sharedStyles.panel} ${styles.pharmacyPanel}`} aria-labelledby="verify-h">
            <h2 id="verify-h">Verify prescription (QR token)</h2>
            <label className={styles.fieldLabel} htmlFor="qr">QR token</label>
            <input id="qr" className={styles.selectField} value={qrToken} onChange={(e) => setQrToken(e.target.value)} placeholder="Paste token" />
            <div className={styles.buttonRow} style={{ marginTop: 12 }}>
              <button type="button" className={styles.primaryAction} disabled={verifyMut.isPending || !qrToken.trim()} onClick={() => verifyMut.mutate(qrToken.trim())}>
                {verifyMut.isPending ? "Verifying…" : "Verify"}
              </button>
            </div>
            {verifyMut.isError ? <p className={styles.fieldError}>{verifyMut.error instanceof Error ? verifyMut.error.message : "Verify failed"}</p> : null}
            {verify ? (
              <div style={{ marginTop: 12 }}>
                <p><strong>Valid:</strong> {String(verify.valid)} {verify.reason ? `— ${verify.reason}` : ""}</p>
                {verify.prescription_id ? <p>Prescription: {verify.prescription_id}</p> : null}
                {verify.valid_to ? <p>Valid to: {new Date(verify.valid_to).toLocaleString()}</p> : null}
                {verify.items?.length ? (
                  <ul>
                    {verify.items.map((it) => (
                      <li key={it.id}>
                        {it.drug_code} ({it.dose}, {it.frequency}) — remaining {it.remaining_qty}/{it.total_qty} — <code>{it.id}</code>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className={`${sharedStyles.panel} ${styles.pharmacyPanel}`} aria-labelledby="disp-h">
            <h2 id="disp-h">Dispense</h2>
            <label className={styles.fieldLabel} htmlFor="itemid">Item ID (from verify)</label>
            <input id="itemid" className={styles.selectField} value={itemId} onChange={(e) => setItemId(e.target.value)} />
            <label className={styles.fieldLabel} htmlFor="qty">Quantity</label>
            <input id="qty" type="number" min={1} className={styles.selectField} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
            <div className={styles.buttonRow} style={{ marginTop: 12 }}>
              <button
                type="button"
                className={styles.primaryAction}
                disabled={dispenseMut.isPending || !qrToken.trim() || !itemId.trim()}
                onClick={() => dispenseMut.mutate()}
              >
                {dispenseMut.isPending ? "Dispensing…" : "Dispense (Idempotency-Key auto)"}
              </button>
            </div>
            {dispenseMut.isError ? <p className={styles.fieldError}>{dispenseMut.error instanceof Error ? dispenseMut.error.message : "Dispense failed"}</p> : null}
            {dispense ? (
              <p style={{ marginTop: 12 }}>
                Dispensed {dispense.qty_dispensed}, remaining {dispense.remaining_qty}, status {dispense.prescription_status}.
              </p>
            ) : null}
          </section>

          <section className={`${sharedStyles.panel} ${styles.pharmacyPanel}`} aria-labelledby="led-h">
            <h2 id="led-h">Ledger</h2>
            {ledgerQ.isLoading ? <p>Loading…</p> : null}
            {ledgerQ.isError ? <p className={styles.fieldError}>{ledgerQ.error instanceof Error ? ledgerQ.error.message : "Failed"}</p> : null}
            {ledgerItems.length ? (
              <ul className={styles.activityList}>
                {ledgerItems.map((e) => (
                  <li key={e.ledger_id} className={styles.activityItem}>
                    <span className={styles.activityCopy}>
                      <strong>{e.qty} units</strong>
                      <small>item {e.item_id.slice(0, 8)}… pharmacy {e.pharmacy_id.slice(0, 8)}…</small>
                      <time>{new Date(e.dispensed_at).toLocaleString()}</time>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.emptyState}>No ledger entries.</p>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
