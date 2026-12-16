"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { ACTIVITIES, dailyTarget, GOALS, type Activity, type Goal } from "@/lib/profile";
import { BackIcon, CheckIcon } from "@/components/Icons";

export default function OnboardingPage() {
  const router = useRouter();
  const { setProfile, user } = useStore();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);

  const target = goal && activity ? dailyTarget(goal, activity) : 0;

  const next = () => {
    if (step < 2) return setStep(step + 1);
    if (!goal || !activity) return;
    setProfile({ goal, activity, targetKcal: target });
    router.replace(user ? "/" : "/signup");
  };

  const canNext = step === 0 ? !!goal : step === 1 ? !!activity : true;

  return (
    <div className="flow">
      <header className="flow-head">
        <button
          type="button"
          className="icon-btn"
          aria-label="Back"
          onClick={() => (step === 0 ? router.push("/") : setStep(step - 1))}
        >
          <BackIcon />
        </button>
        <div className="progress progress-steps" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step + 1}>
          <span style={{ width: `${((step + 1) / 3) * 100}%` }} />
        </div>
        <span className="step-count">{step + 1}/3</span>
      </header>

      {step === 0 && (
        <section className="flow-body">
          <h1 className="flow-title">What&apos;s your goal?</h1>
          <div className="choices" role="radiogroup">
            {GOALS.map((g) => (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={goal === g.id}
                className={`choice${goal === g.id ? " choice-on" : ""}`}
                onClick={() => setGoal(g.id)}
              >
                <span className="choice-text">
                  <span className="choice-label">{g.label}</span>
                  <span className="choice-hint">{g.hint}</span>
                </span>
                <span className="choice-check">{goal === g.id && <CheckIcon size={18} />}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="flow-body">
          <h1 className="flow-title">How active are you?</h1>
          <div className="choices" role="radiogroup">
            {ACTIVITIES.map((a) => (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={activity === a.id}
                className={`choice${activity === a.id ? " choice-on" : ""}`}
                onClick={() => setActivity(a.id)}
              >
                <span className="choice-text">
                  <span className="choice-label">{a.label}</span>
                  <span className="choice-hint">{a.hint}</span>
                </span>
                <span className="choice-check">{activity === a.id && <CheckIcon size={18} />}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="flow-body target">
          <h1 className="flow-title">Your daily target</h1>
          <div className="target-number">
            <span className="kcal-number" data-testid="target-kcal">{target.toLocaleString("en-US")}</span>
            <span className="kcal-unit">kcal</span>
          </div>
          <p className="note">
            Based on your goal and activity. You can change it later in Account.
          </p>
        </section>
      )}

      <footer className="flow-foot">
        <button type="button" className="btn btn-primary btn-block" disabled={!canNext} onClick={next}>
          {step === 2 ? "Start snapping" : "Next"}
        </button>
      </footer>
    </div>
  );
}
