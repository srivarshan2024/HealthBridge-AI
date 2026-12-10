"use client";

import { useState, type FormEvent } from "react";
import dashboardStyles from "./dashboard/patient-dashboard.module.css";
import { DEMO_TODAY, usePatientDemo } from "./patient-demo-context";
import { DashboardIcon } from "./dashboard/dashboard-icon";

type Mood = "Great" | "Okay" | "Low";
type SleepQuality = "Restful" | "Fair" | "Poor";

export function PatientWellnessForm() {
  const [mood, setMood] = useState<Mood>("Okay");
  const [energy, setEnergy] = useState(3);
  const [sleepQuality, setSleepQuality] = useState<SleepQuality>("Fair");
  const [saved, setSaved] = useState(false);
  const { addCheckIn, isReady, state } = usePatientDemo();

  function saveCheckIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isReady) return;

    addCheckIn({
      id: `check-in-${DEMO_TODAY}-${state.checkIns.length + 1}`,
      date: DEMO_TODAY,
      createdAt: `${DEMO_TODAY}T17:00:00.000Z`,
      mood,
      energy,
      sleepQuality,
    });
    setSaved(true);
  }

  return (
    <form className={dashboardStyles.checkInForm} onSubmit={saveCheckIn}>
      <fieldset className={dashboardStyles.choiceGroup}>
        <legend>Mood</legend>
        <div className={dashboardStyles.moodChoices}>
          {(["Great", "Okay", "Low"] as const).map((option) => (
            <button
              aria-pressed={mood === option}
              className={dashboardStyles.moodChoice}
              key={option}
              onClick={() => {
                setMood(option);
                setSaved(false);
              }}
              type="button"
            >
              {option}
            </button>
          ))}
        </div>
      </fieldset>

      <div className={dashboardStyles.rangeHeading}>
        <label htmlFor="patient-energy-level">Energy level</label>
        <output htmlFor="patient-energy-level">{energy} of 5</output>
      </div>
      <input
        className={dashboardStyles.energyRange}
        id="patient-energy-level"
        max="5"
        min="1"
        onChange={(event) => {
          setEnergy(Number(event.target.value));
          setSaved(false);
        }}
        type="range"
        value={energy}
      />
      <div aria-hidden="true" className={dashboardStyles.rangeLabels}>
        <span>Low</span>
        <span>High</span>
      </div>

      <fieldset className={dashboardStyles.choiceGroup}>
        <legend>Sleep quality</legend>
        <div className={dashboardStyles.sleepChoices}>
          {(["Restful", "Fair", "Poor"] as const).map((option) => (
            <button
              aria-pressed={sleepQuality === option}
              className={`${dashboardStyles.sleepChoice} ${sleepQuality === option ? dashboardStyles.sleepSelected : ""}`}
              key={option}
              onClick={() => {
                setSleepQuality(option);
                setSaved(false);
              }}
              type="button"
            >
              {option}
            </button>
          ))}
        </div>
      </fieldset>

      <button
        className={dashboardStyles.submitCheckIn}
        disabled={!isReady}
        type="submit"
      >
        {saved ? (
          <>
            <DashboardIcon name="check" />
            Check-in saved
          </>
        ) : (
          <>
            Save demo check-in
            <DashboardIcon name="arrow" />
          </>
        )}
      </button>
      {saved ? (
        <p className={dashboardStyles.confirmation} role="status">
          <DashboardIcon name="check" />
          Saved to this browser’s fictional demo history only.
        </p>
      ) : null}
    </form>
  );
}
