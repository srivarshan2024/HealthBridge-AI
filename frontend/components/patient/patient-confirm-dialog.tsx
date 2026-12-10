"use client";

import { useEffect, useRef } from "react";
import styles from "./patient-features.module.css";

export function PatientConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
  onClosed,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  onClosed?: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) {
      dialog.close();
      onClosed?.();
    }
  }, [onClosed, open]);

  return (
    <dialog
      aria-describedby="patient-confirm-description"
      aria-labelledby="patient-confirm-title"
      className={styles.confirmDialog}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      ref={dialogRef}
    >
      <p className={styles.eyebrow}>DEMO ACTION</p>
      <h2 id="patient-confirm-title">{title}</h2>
      <p id="patient-confirm-description">{description}</p>
      <div className={styles.dialogActions}>
        <button
          autoFocus
          className={styles.secondaryButton}
          onClick={onCancel}
          type="button"
        >
          Keep current access
        </button>
        <button
          className={styles.dangerButton}
          onClick={onConfirm}
          type="button"
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
