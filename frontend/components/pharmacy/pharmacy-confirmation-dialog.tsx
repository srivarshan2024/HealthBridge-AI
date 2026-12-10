"use client";

import { useEffect, useRef } from "react";
import { formatDemoQuantity } from "./pharmacy-demo-utils";
import styles from "./pharmacy-features.module.css";

export function PharmacyConfirmationDialog({
  open,
  quantity,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  quantity: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    function handleCancel(event: Event) {
      event.preventDefault();
      onCancel();
    }
    dialog.addEventListener("cancel", handleCancel);
    return () => dialog.removeEventListener("cancel", handleCancel);
  }, [onCancel]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLButtonElement>("[data-initial-focus]")?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      aria-labelledby="dispense-confirmation-heading"
      aria-describedby="dispense-confirmation-description"
      className={styles.confirmationDialog}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        }
      }}
      ref={dialogRef}
    >
      <p className={styles.eyebrow}>Final demo confirmation</p>
      <h2 id="dispense-confirmation-heading">
        Complete fictional dispense?
      </h2>
      <p id="dispense-confirmation-description">
        This will add {formatDemoQuantity(quantity)} to the local demo ledger. No
        medicine is dispensed and no inventory changes.
      </p>
      <div className={styles.buttonRow}>
        <button
          className={styles.secondaryButton}
          data-initial-focus
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
        <button
          className={styles.primaryButton}
          onClick={onConfirm}
          type="button"
        >
          Confirm complete demo dispense
        </button>
      </div>
    </dialog>
  );
}
