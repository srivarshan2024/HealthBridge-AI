"use client";

import { useMemo, useState, type FormEvent } from "react";
import { DashboardIcon } from "./dashboard/dashboard-icon";
import {
  appointmentTimeSlots,
  sampleDoctors,
} from "./patient-demo-data";
import {
  DEMO_TODAY,
  usePatientDemo,
  type PatientAppointment,
} from "./patient-demo-context";
import { PatientSectionLayout } from "./patient-section-layout";
import styles from "./patient-features.module.css";

function formatAppointmentDate(dateValue: string) {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${dateValue}T12:00:00`));
}

export function PatientAppointmentsPage() {
  const { state, addAppointment, isReady } = usePatientDemo();
  const today = DEMO_TODAY;
  const [doctorId, setDoctorId] = useState(sampleDoctors[0].id);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<PatientAppointment | null>(
    null,
  );

  const doctor = sampleDoctors.find((item) => item.id === doctorId);
  const sortedAppointments = useMemo(
    () =>
      [...state.appointments].sort((left, right) =>
        `${left.date} ${left.time}`.localeCompare(`${right.date} ${right.time}`),
      ),
    [state.appointments],
  );

  function isSlotUnavailable(slot: string) {
    return Boolean(
      doctor?.unavailableSlots.includes(slot) ||
        state.appointments.some(
          (appointment) =>
            appointment.doctorId === doctorId &&
            appointment.date === date &&
            appointment.time === slot,
        ),
    );
  }

  function bookAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setConfirmation(null);

    if (!isReady || !doctor) return;
    if (!date || date < today) {
      setError("Choose today or a future date for this demo appointment.");
      return;
    }
    if (!time || isSlotUnavailable(time)) {
      setError("Choose an available sample time slot.");
      return;
    }

    const appointment: PatientAppointment = {
      id: `appointment-${doctor.id}-${date}-${time.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      doctorId: doctor.id,
      doctor: doctor.name,
      specialty: doctor.specialty,
      location: doctor.location,
      date,
      time,
    };
    addAppointment(appointment);
    setConfirmation(appointment);
    setDate("");
    setTime("");
  }

  return (
    <PatientSectionLayout
      activeHref="/patient/appointments"
      title="Appointments"
    >
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Patient scheduling demo</p>
            <h2>Book a sample appointment</h2>
            <p>
              Choose a fictional provider, date, and available time slot.
              Booking changes are saved in this browser only.
            </p>
          </div>
          <span className={styles.demoBadge}>DEMO BOOKING</span>
        </div>

        {confirmation ? (
          <section
            aria-labelledby="booking-confirmation-title"
            className={styles.confirmationPanel}
            role="status"
          >
            <span className={styles.confirmationIcon}>
              <DashboardIcon name="check" />
            </span>
            <div>
              <p className={styles.eyebrow}>Demo confirmation</p>
              <h3 id="booking-confirmation-title">Sample visit booked</h3>
              <p>
                {confirmation.doctor} · {formatAppointmentDate(confirmation.date)}{" "}
                at {confirmation.time}
              </p>
              <p className={styles.mutedText}>
                This is a local demonstration; no provider was contacted.
              </p>
            </div>
            <button
              className={styles.secondaryButton}
              onClick={() => setConfirmation(null)}
              type="button"
            >
              Book another demo visit
            </button>
          </section>
        ) : null}

        <div className={styles.twoColumnLayout}>
          <section aria-labelledby="booking-form-heading" className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.eyebrow}>Fictional availability</p>
                <h3 id="booking-form-heading">Appointment details</h3>
              </div>
            </div>
            <form className={styles.formStack} onSubmit={bookAppointment}>
              <label className={styles.field} htmlFor="appointment-doctor">
                <span>Sample doctor</span>
                <select
                  id="appointment-doctor"
                  onChange={(event) => {
                    setDoctorId(event.target.value);
                    setTime("");
                    setError("");
                  }}
                  value={doctorId}
                >
                  {sampleDoctors.map((sampleDoctor) => (
                    <option key={sampleDoctor.id} value={sampleDoctor.id}>
                      {sampleDoctor.name} — {sampleDoctor.specialty}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.field} htmlFor="appointment-date">
                <span>Date</span>
                <input
                  id="appointment-date"
                  min={today}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setTime("");
                    setError("");
                  }}
                  required
                  type="date"
                  value={date}
                />
              </label>

              <label className={styles.field} htmlFor="appointment-time">
                <span>Available time slot</span>
                <select
                  id="appointment-time"
                  onChange={(event) => {
                    setTime(event.target.value);
                    setError("");
                  }}
                  required
                  value={time}
                >
                  <option value="">Select a time</option>
                  {appointmentTimeSlots.map((slot) => (
                    <option
                      disabled={!date || isSlotUnavailable(slot)}
                      key={slot}
                      value={slot}
                    >
                      {slot}
                      {doctor?.unavailableSlots.includes(slot)
                        ? " · Unavailable in demo"
                        : state.appointments.some(
                              (appointment) =>
                                appointment.doctorId === doctorId &&
                                appointment.date === date &&
                                appointment.time === slot,
                            )
                          ? " · Already booked"
                          : ""}
                    </option>
                  ))}
                </select>
              </label>

              <p className={styles.inlineNotice} role="note">
                Appointment availability and providers are fictional. Demo
                dates begin Dec 9, 2026. No appointment request leaves this
                device.
              </p>
              {error ? (
                <p className={styles.errorMessage} role="alert">
                  {error}
                </p>
              ) : null}
              <button
                className={styles.primaryButton}
                disabled={!isReady}
                type="submit"
              >
                Confirm demo booking
                <DashboardIcon name="arrow" />
              </button>
            </form>
          </section>

          <section aria-labelledby="appointments-list-heading" className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.eyebrow}>Saved in this browser</p>
                <h3 id="appointments-list-heading">Sample appointments</h3>
              </div>
              <span className={styles.countBadge}>
                {sortedAppointments.length}
              </span>
            </div>
            {sortedAppointments.length ? (
              <ul className={styles.timelineList}>
                {sortedAppointments.map((appointment) => (
                  <li className={styles.timelineItem} key={appointment.id}>
                    <span className={styles.timelineIcon}>
                      <DashboardIcon name="appointments" />
                    </span>
                    <div>
                      <strong>{appointment.doctor}</strong>
                      <span>{appointment.specialty}</span>
                      <small>
                        {formatAppointmentDate(appointment.date)} ·{" "}
                        {appointment.time}
                      </small>
                    </div>
                    <span className={styles.statusBadge}>Demo booked</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.emptyState} role="status">
                No sample appointments have been booked.
              </p>
            )}
          </section>
        </div>
      </section>
    </PatientSectionLayout>
  );
}
