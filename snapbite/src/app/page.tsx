"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { formatLongDate, dayKey } from "@/lib/date";
import { sumMacros, useStore } from "@/lib/store";
import { MacroCards } from "@/components/MacroCards";
import { MealRow } from "@/components/MealRow";
import { SnapFlow } from "@/components/SnapFlow";
import { CloudOffIcon } from "@/components/Icons";

export default function TodayPage() {
  const { ready, meals, pending, online, profile, scansLeft } = useStore();
  const today = dayKey();
  const todays = meals.filter((m) => m.day === today);
  const pendingToday = pending.filter((p) => p.day === today);
  const total = sumMacros(todays);

  return (
    <>
      <header className="page-head">
        <p className="date">{formatLongDate()}</p>
        <h1 className="title">Today</h1>
      </header>

      {!online && (
        <div className="banner" role="status">
          <CloudOffIcon size={18} /> You&apos;re offline. New meals will be saved when you&apos;re back online.
        </div>
      )}

      <section className="card total-card" aria-label="Daily total">
        <span className="label">Daily total</span>
        <div className="kcal-big">
          <span className="kcal-number" data-testid="daily-kcal">{ready ? total.kcal : "–"}</span>
          <span className="kcal-unit">kcal</span>
        </div>
        {profile && (
          <>
            <div className="progress" aria-hidden>
              <span style={{ width: `${Math.min(100, (total.kcal / profile.targetKcal) * 100)}%` }} />
            </div>
            <p className="target-line">
              {total.kcal <= profile.targetKcal
                ? `${(profile.targetKcal - total.kcal).toLocaleString("en-US")} kcal left of ${profile.targetKcal.toLocaleString("en-US")}`
                : `${(total.kcal - profile.targetKcal).toLocaleString("en-US")} kcal over your ${profile.targetKcal.toLocaleString("en-US")} target`}
            </p>
          </>
        )}
        <MacroCards macros={total} compact />
      </section>

      {ready && (
        <Link href="/upgrade" className={`scan-counter${scansLeft === 0 ? " scan-counter-out" : ""}`} data-testid="scan-counter">
          {scansLeft === 0
            ? "No free scans left · Upgrade"
            : `${scansLeft} free scan${scansLeft === 1 ? "" : "s"} left`}
        </Link>
      )}

      <section className="meals" aria-label="Meals today">
        <h2 className="section-title">Meals</h2>
        {ready && todays.length === 0 && pendingToday.length === 0 && (
          <div className="empty card">
            <p className="empty-title">No meals yet today</p>
            <p className="empty-sub">Tap &ldquo;Snap a meal&rdquo; to add your first one.</p>
          </div>
        )}
        <ul className="meal-list">
          {pendingToday.map((p) => (
            <li key={p.id} className="meal-row">
              <img src={p.thumb} alt="" className="meal-thumb" />
              <div className="meal-info">
                <span className="meal-name">Waiting for connection</span>
                <span className="meal-sub">Will be estimated when you&apos;re back online</span>
              </div>
              <span className="spinner spinner-sm" />
            </li>
          ))}
          {todays.map((m) => (
            <MealRow key={m.id} meal={m} />
          ))}
        </ul>
      </section>

      <SnapFlow />
    </>
  );
}
