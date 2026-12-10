"use client";

import { useMemo, useState } from "react";
import { DashboardIcon } from "./dashboard/dashboard-icon";
import { patientHealthRecords } from "./patient-demo-data";
import { PatientSectionLayout } from "./patient-section-layout";
import styles from "./patient-features.module.css";

export function PatientRecordsPage() {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(patientHealthRecords[0]?.id ?? "");

  const records = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return patientHealthRecords;
    return patientHealthRecords.filter((record) =>
      [
        record.type,
        record.date,
        record.provider,
        record.category,
        record.summary,
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [search]);

  const selectedRecord =
    records.find((record) => record.id === selectedId) ?? records[0] ?? null;

  return (
    <PatientSectionLayout activeHref="/patient/records" title="Health records">
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Fictional medical history</p>
            <h2>Records and report previews</h2>
            <p>
              Explore sample record summaries and non-clinical report
              placeholders.
            </p>
          </div>
          <span className={styles.demoBadge}>DEMO RECORDS</span>
        </div>

        <div className={styles.recordsLayout}>
          <section aria-labelledby="record-list-heading" className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.eyebrow}>Record library</p>
                <h3 id="record-list-heading">Sample records</h3>
              </div>
              <span className={styles.countBadge}>{records.length}</span>
            </div>
            <label className={styles.field}>
              <span>Search records</span>
              <input
                aria-label="Search fictional health records"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search title, provider, or type"
                type="search"
                value={search}
              />
            </label>

            {records.length ? (
              <ul className={styles.recordChoices}>
                {records.map((record) => (
                  <li key={record.id}>
                    <button
                      aria-pressed={selectedRecord?.id === record.id}
                      className={styles.recordChoice}
                      onClick={() => setSelectedId(record.id)}
                      type="button"
                    >
                      <span className={styles.recordIcon}>
                        <DashboardIcon name="records" />
                      </span>
                      <span className={styles.recordChoiceText}>
                        <strong>{record.type}</strong>
                        <small>
                          {record.category} · {record.date}
                        </small>
                        <small>{record.provider}</small>
                      </span>
                      <DashboardIcon name="chevron" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles.emptyState} role="status">
                <strong>No sample records found</strong>
                <span>Try a different title, provider, or record type.</span>
                <button
                  className={styles.textButton}
                  onClick={() => setSearch("")}
                  type="button"
                >
                  Clear search
                </button>
              </div>
            )}
          </section>

          <section aria-labelledby="record-detail-heading" className={styles.panel}>
            {selectedRecord ? (
              <>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.eyebrow}>DEMO REPORT VIEWER</p>
                    <h3 id="record-detail-heading">{selectedRecord.type}</h3>
                  </div>
                  <span className={styles.statusBadge}>Sample only</span>
                </div>
                <dl className={styles.detailGrid}>
                  <div>
                    <dt>Record type</dt>
                    <dd>{selectedRecord.category}</dd>
                  </div>
                  <div>
                    <dt>Date</dt>
                    <dd>{selectedRecord.date}</dd>
                  </div>
                  <div>
                    <dt>Sample provider</dt>
                    <dd>{selectedRecord.provider}</dd>
                  </div>
                </dl>
                <p className={styles.recordSummary}>{selectedRecord.summary}</p>
                <div className={styles.reportPreview}>
                  <h4>Report preview · Demonstration content</h4>
                  <ul>
                    {selectedRecord.report.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
                <p className={styles.inlineNotice} role="note">
                  These fictional summaries are not medical records, clinical
                  findings, or a basis for care.
                </p>
              </>
            ) : (
              <div className={styles.emptyState}>
                <strong>Select a sample record</strong>
                <span>Record details will appear here.</span>
              </div>
            )}
          </section>
        </div>
      </section>
    </PatientSectionLayout>
  );
}
