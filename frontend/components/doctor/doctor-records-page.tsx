"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { patientHealthRecords } from "../patient/patient-demo-data";
import { useHealthBridgeDemo } from "../patient/patient-demo-context";
import { DEMO_DOCTOR_ID, DEMO_DOCTOR_NAME, DEMO_PATIENT_ID, doctorSamplePatients } from "./doctor-demo-data";
import { doctorAccessLabel, getDoctorPatientAccess } from "./doctor-access-utils";
import { DoctorSectionLayout } from "./doctor-section-layout";
import styles from "./doctor-features.module.css";

export function DoctorRecordsPage({
  patientId,
}: {
  patientId?: string;
}) {
  const { state, isReady, saveDoctorNote } = useHealthBridgeDemo();
  const [selectedRecordId, setSelectedRecordId] = useState(
    patientHealthRecords[0]?.id ?? "",
  );
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteStatus, setNoteStatus] = useState("");
  const patient =
    patientId === undefined
      ? doctorSamplePatients.find((item) => item.id === DEMO_PATIENT_ID)
      : doctorSamplePatients.find((item) => item.id === patientId);
  const access = getDoctorPatientAccess(
    state.consents,
    state.accessRequests,
    patient?.id ?? "",
    DEMO_DOCTOR_ID,
  );
  const notes = state.doctorNotes
    .filter(
      (note) =>
        note.patientId === patient?.id && note.doctorId === DEMO_DOCTOR_ID,
    )
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  const selectedRecord =
    patientHealthRecords.find((record) => record.id === selectedRecordId) ??
    patientHealthRecords[0];

  function startNewNote() {
    setSelectedNoteId(null);
    setNoteTitle("");
    setNoteContent("");
    setNoteStatus("");
  }

  function selectNote(id: string) {
    const note = notes.find((item) => item.id === id);
    if (!note) return;
    setSelectedNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteStatus("");
  }

  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!patient) {
      setNoteStatus("Select a listed sample patient before saving a note.");
      return;
    }
    const id = saveDoctorNote({
      id: selectedNoteId ?? undefined,
      patientId: patient.id,
      doctorId: DEMO_DOCTOR_ID,
      doctorName: DEMO_DOCTOR_NAME,
      title: noteTitle.trim(),
      content: noteContent.trim(),
    });
    if (id) {
      setSelectedNoteId(id);
      setNoteStatus("Clinical note saved to this browser's demo state.");
    } else {
      setNoteStatus("The note was not saved because active demo consent is unavailable.");
    }
  }

  return (
    <DoctorSectionLayout activeHref="/doctor/records" title="Health records">
      <div className={styles.featurePage}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Protected sample records</p>
            <h2>Patient history and clinical notes</h2>
            <p>
              Record previews and editable notes are hidden unless the selected
              patient has active demo consent for Dr. Maya Chen.
            </p>
          </div>
          <span className={styles.demoBadge}>FICTIONAL CONTENT</span>
        </div>

        <section className={styles.panel}>
          <div className={styles.fieldGrid}>
            <div>
              <p className={styles.eyebrow}>Selected patient</p>
              <h3>{patient?.name ?? "Unknown demo patient"}</h3>
              <p className={styles.panelDescription}>
                Fictional patient ID: {patient?.id ?? patientId ?? "Not selected"}
              </p>
            </div>
            <div className={styles.statusHeader}>
              <strong>Access status</strong>
              <span
                className={`${styles.statusBadge} ${
                  access.status === "active"
                    ? styles.activeStatus
                    : access.status === "pending"
                      ? styles.pendingStatus
                      : access.status === "expired"
                        ? styles.expiredStatus
                        : access.status === "revoked"
                          ? styles.revokedStatus
                          : styles.noneStatus
                }`}
                role="status"
              >
                {!isReady ? "Checking saved demo consent" : doctorAccessLabel(access)}
              </span>
            </div>
          </div>
        </section>

        {!patient ? (
          <div className={styles.panel} role="status">
            This demo patient ID is not in the sample directory. No protected
            details are available.
            <div className={styles.buttonRow}>
              <Link
                className={styles.secondaryButton}
                href="/doctor/patients"
              >
                Return to sample patients
              </Link>
            </div>
          </div>
        ) : !isReady ? (
          <div className={styles.panel} role="status">
            Checking saved demo consent. Protected sample content remains
            hidden until this check finishes.
          </div>
        ) : access.status !== "active" ? (
          <section aria-labelledby="locked-records-heading" className={styles.panel}>
            <h3 id="locked-records-heading">Protected details are unavailable</h3>
            <p className={styles.panelDescription}>
              {access.status === "pending"
                ? "The Patient demo has a pending request. Records remain hidden until an active consent is approved."
                : "An active, unexpired demo consent is required before this screen will display sample record details or clinical notes."}
            </p>
            <div className={styles.buttonRow}>
              {access.status !== "pending" && patient.patientPortalLinked ? (
                <Link
                  className={styles.primaryButton}
                  href={`/doctor/patients/${patient.id}`}
                >
                  Request access from the Patient demo
                </Link>
              ) : null}
              {access.status === "pending" ? (
                <Link
                  className={styles.secondaryButton}
                  href="/patient/access-requests"
                >
                  Review pending Patient demo request
                </Link>
              ) : null}
            </div>
          </section>
        ) : !patient.patientPortalLinked ? (
          <div className={styles.panel} role="status">
            <h3>No linked sample history</h3>
            <p className={styles.panelDescription}>
              This fictional directory profile has no matching Patient portal
              record dataset. No record details are available for it.
            </p>
          </div>
        ) : (
          <div className={styles.featurePage}>
            <div className={styles.panelGrid}>
              <section
                aria-labelledby="history-records-heading"
                className={styles.panel}
              >
                <p className={styles.eyebrow}>Patient-approved demo preview</p>
                <h3 id="history-records-heading">Medical history</h3>
                <p className={styles.panelDescription}>
                  These same fictional examples appear in the Patient records
                  viewer. They are not clinical records or findings.
                </p>
                <ul className={styles.recordList}>
                  {patientHealthRecords.map((record) => (
                    <li key={record.id}>
                      <button
                        aria-pressed={selectedRecord?.id === record.id}
                        className={styles.recordButton}
                        onClick={() => setSelectedRecordId(record.id)}
                        type="button"
                      >
                        <strong>{record.type}</strong>
                        <small>
                          {record.category} · {record.date} · {record.provider}
                        </small>
                        <span aria-hidden="true">View</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              {selectedRecord ? (
                <section
                  aria-labelledby="doctor-record-detail-heading"
                  className={styles.panel}
                >
                  <p className={styles.eyebrow}>DEMO REPORT PREVIEW</p>
                  <h3 id="doctor-record-detail-heading">
                    {selectedRecord.type}
                  </h3>
                  <dl className={styles.detailsList}>
                    <div>
                      <dt>Record category</dt>
                      <dd>{selectedRecord.category}</dd>
                    </div>
                    <div>
                      <dt>Sample date</dt>
                      <dd>{selectedRecord.date}</dd>
                    </div>
                    <div>
                      <dt>Sample provider</dt>
                      <dd>{selectedRecord.provider}</dd>
                    </div>
                  </dl>
                  <p className={styles.panelDescription}>
                    {selectedRecord.summary}
                  </p>
                  <ul className={styles.reportList}>
                    {selectedRecord.report.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                  <p className={styles.notice} role="note">
                    This display does not provide medical advice and must not be
                    used for care decisions.
                  </p>
                </section>
              ) : null}
            </div>

            <section aria-labelledby="clinical-notes-heading" className={styles.panel}>
              <div className={styles.statusHeader}>
                <div>
                  <p className={styles.eyebrow}>Local browser demo</p>
                  <h3 id="clinical-notes-heading">Clinical notes workspace</h3>
                </div>
                <button
                  className={styles.secondaryButton}
                  onClick={startNewNote}
                  type="button"
                >
                  New note
                </button>
              </div>
              <p className={styles.panelDescription}>
                Create and edit fictional notes. Saved content stays in this
                browser and is not a clinical record.
              </p>
              {notes.length ? (
                <ul aria-label="Saved demo notes" className={styles.noteList}>
                  {notes.map((note) => (
                    <li key={note.id}>
                      <button
                        aria-pressed={selectedNoteId === note.id}
                        className={styles.noteButton}
                        onClick={() => selectNote(note.id)}
                        type="button"
                      >
                        <span>{note.title}</span>
                        <small>Updated {note.updatedAt.slice(0, 10)}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.emptyState} role="status">
                  <strong>No saved sample notes</strong>
                  <span>Create a fictional note to try the editor.</span>
                </p>
              )}
              <form onSubmit={saveNote}>
                <div className={styles.fieldGrid}>
                  <label className={styles.field} htmlFor="demo-note-title">
                    Note title
                    <input
                      id="demo-note-title"
                      maxLength={100}
                      onChange={(event) => setNoteTitle(event.target.value)}
                      required
                      value={noteTitle}
                    />
                  </label>
                  <label className={styles.field} htmlFor="demo-note-content">
                    Note content
                    <textarea
                      id="demo-note-content"
                      maxLength={2000}
                      onChange={(event) => setNoteContent(event.target.value)}
                      required
                      value={noteContent}
                    />
                  </label>
                </div>
                <div className={styles.buttonRow}>
                  <button className={styles.primaryButton} type="submit">
                    Save demo note
                  </button>
                  <span aria-live="polite" className={styles.inlineStatus} role="status">
                    {noteStatus}
                  </span>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </DoctorSectionLayout>
  );
}
