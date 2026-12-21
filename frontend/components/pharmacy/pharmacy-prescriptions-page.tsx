"use client";

import Link from "next/link";
import { PharmacyFeatureLayout } from "./pharmacy-feature-layout";
import styles from "./pharmacy-features.module.css";

export function PharmacyPrescriptionsPage() {
  return (
    <PharmacyFeatureLayout activeHref="/pharmacy/prescriptions" eyebrow="Queue" title="Prescription queue">
      <section className={styles.panel}>
        <p className={styles.panelDescription}>
          There is no pharmacist queue list API yet. Use <Link href="/pharmacy/verification">Verification</Link> with a QR/prescription token from the doctor workflow, then dispense from <Link href="/pharmacy/dispensing">Dispensing</Link>.
        </p>
      </section>
    </PharmacyFeatureLayout>
  );
}
