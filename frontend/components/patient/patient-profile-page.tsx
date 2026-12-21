"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { apiGetPatientProfile, apiUpdatePatientProfile } from "@/lib/api";
import { PatientSectionLayout } from "./patient-section-layout";
import styles from "./patient-features.module.css";

export function PatientProfilePage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["patient-profile"],
    queryFn: () => apiGetPatientProfile(),
  });

  const [bloodGroup, setBloodGroup] = useState<string | null>(null);
  const [conditionsText, setConditionsText] = useState<string | null>(null);
  const [allergiesText, setAllergiesText] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: apiUpdatePatientProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(["patient-profile"], updated);
      setBloodGroup(null);
      setConditionsText(null);
      setAllergiesText(null);
      setSaveMsg("Profile updated on server.");
    },
  });

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!data) return;
    setSaveMsg(null);
    const bg = (bloodGroup ?? data.blood_group ?? "").trim();
    const conds = (conditionsText ?? data.conditions.join(", "))
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const algs = (allergiesText ?? data.allergies.join(", "))
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    mutation.mutate({
      blood_group: bg || undefined,
      conditions: conds,
      allergies: algs,
    });
  }

  return (
    <PatientSectionLayout activeHref="/patient/profile" title="Profile">
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>ABHA-linked identity</p>
            <h2>Patient profile</h2>
            <p>Manage your blood group, recorded conditions, and allergies.</p>
          </div>
        </div>

        {isLoading ? (
          <p className={styles.emptyState} role="status">
            Loading profile...
          </p>
        ) : isError ? (
          <div className={styles.panel} role="alert">
            <p>{error instanceof Error ? error.message : "Failed to load profile."}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-lg bg-teal-700 px-3 py-1.5 text-sm text-white"
            >
              Retry
            </button>
          </div>
        ) : data ? (
          <div className={styles.panel}>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 mb-6 text-sm">
              <div>
                <dt className="text-slate-500">Name</dt>
                <dd className="font-medium text-slate-900">{data.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">ABHA ID (Masked)</dt>
                <dd className="font-medium text-slate-900">{data.abha_masked ?? "Not linked"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Date of Birth</dt>
                <dd className="font-medium text-slate-900">{data.date_of_birth}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Aadhaar Verified</dt>
                <dd className="font-medium text-slate-900">
                  {data.aadhaar_verified ? "Verified" : "Optional / Not verified"}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
              <label className={styles.field}>
                <span>Blood group</span>
                <input
                  value={bloodGroup ?? data.blood_group ?? ""}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  placeholder="O+"
                />
              </label>

              <label className={styles.field}>
                <span>Recorded conditions (comma-separated)</span>
                <input
                  value={conditionsText ?? data.conditions.join(", ")}
                  onChange={(e) => setConditionsText(e.target.value)}
                  placeholder="hypertension, asthma"
                />
              </label>

              <label className={styles.field}>
                <span>Allergies (comma-separated)</span>
                <input
                  value={allergiesText ?? data.allergies.join(", ")}
                  onChange={(e) => setAllergiesText(e.target.value)}
                  placeholder="penicillin, peanut"
                />
              </label>

              {mutation.isError ? (
                <p role="alert" className="text-sm text-red-700">
                  {mutation.error instanceof Error ? mutation.error.message : "Update failed"}
                </p>
              ) : null}
              {saveMsg ? (
                <p role="status" className="text-sm text-teal-700">
                  {saveMsg}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={mutation.isPending}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {mutation.isPending ? "Saving..." : "Save changes"}
              </button>
            </form>
          </div>
        ) : null}
      </section>
    </PatientSectionLayout>
  );
}
