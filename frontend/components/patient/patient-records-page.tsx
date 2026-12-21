"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { apiGetRecords, type RecordItem } from "@/lib/api";
import { DashboardIcon } from "./dashboard/dashboard-icon";
import { PatientSectionLayout } from "./patient-section-layout";
import styles from "./patient-features.module.css";

function getRecordTitle(item: RecordItem): string {
  const res = item.fhir_resource;
  const code = res.code as { text?: string } | undefined;
  if (code?.text) return code.text;
  if (typeof res.description === "string" && res.description) return res.description;
  return item.type;
}

export function PatientRecordsPage() {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["patient-records"],
    queryFn: () => apiGetRecords(),
  });

  const records = useMemo(() => {
    const list = data?.items ?? [];
    const query = search.trim().toLowerCase();
    if (!query) return list;
    return list.filter((record) => {
      const title = getRecordTitle(record).toLowerCase();
      return (
        title.includes(query) ||
        record.type.toLowerCase().includes(query) ||
        record.source.toLowerCase().includes(query)
      );
    });
  }, [data, search]);

  const selectedRecord =
    records.find((r, idx) => (r.id ?? `rec-${idx}`) === selectedId) ?? records[0] ?? null;

  return (
    <PatientSectionLayout activeHref="/patient/records" title="Health records">
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>FHIR R4 Medical History</p>
            <h2>Records and report previews</h2>
            <p>View your verified FHIR R4 clinical records stored on the server.</p>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>

        {isLoading ? (
          <p className={styles.emptyState} role="status">
            Loading health records...
          </p>
        ) : isError ? (
          <div className={styles.panel} role="alert">
            <p>{error instanceof Error ? error.message : "Failed to load records."}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-lg bg-teal-700 px-3 py-1.5 text-sm text-white"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className={styles.recordsLayout}>
            <section aria-labelledby="record-list-heading" className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.eyebrow}>Record library</p>
                  <h3 id="record-list-heading">Health records</h3>
                </div>
                <span className={styles.countBadge}>{records.length}</span>
              </div>
              <label className={styles.field}>
                <span>Search records</span>
                <input
                  aria-label="Search health records"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search title, FHIR type, or source"
                  type="search"
                  value={search}
                />
              </label>

              {records.length ? (
                <ul className={styles.recordChoices}>
                  {records.map((record, idx) => {
                    const key = record.id ?? `rec-${idx}`;
                    const dateStr = record.created_at ? record.created_at.slice(0, 10) : "Recent";
                    return (
                      <li key={key}>
                        <button
                          aria-pressed={(selectedRecord?.id ?? "") === (record.id ?? "")}
                          className={styles.recordChoice}
                          onClick={() => setSelectedId(key)}
                          type="button"
                        >
                          <span className={styles.recordIcon}>
                            <DashboardIcon name="records" />
                          </span>
                          <span className={styles.recordChoiceText}>
                            <strong>{getRecordTitle(record)}</strong>
                            <small>
                              {record.type} · {dateStr}
                            </small>
                            <small>{record.source}</small>
                          </span>
                          <DashboardIcon name="chevron" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className={styles.emptyState} role="status">
                  No health records found.
                </p>
              )}
            </section>

            <section aria-labelledby="record-detail-heading" className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.eyebrow}>FHIR R4 Resource</p>
                  <h3 id="record-detail-heading">
                    {selectedRecord ? getRecordTitle(selectedRecord) : "Select a record"}
                  </h3>
                </div>
              </div>
              {selectedRecord ? (
                <div className="space-y-3 text-sm">
                  <p className="text-slate-600">
                    Type: <strong>{selectedRecord.type}</strong> · Status:{" "}
                    <strong>{selectedRecord.status}</strong> · Source:{" "}
                    <strong>{selectedRecord.source}</strong>
                  </p>
                  <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs text-slate-100">
                    {JSON.stringify(selectedRecord.fhir_resource, null, 2)}
                  </pre>
                </div>
              ) : (
                <p className={styles.emptyState}>Select a record to inspect its FHIR R4 payload.</p>
              )}
            </section>
          </div>
        )}
      </section>
    </PatientSectionLayout>
  );
}
