"use client";

import { formatDayLabel } from "@/lib/date";
import { sumMacros, useStore } from "@/lib/store";
import { MealRow } from "@/components/MealRow";
import type { Meal } from "@/lib/types";

export default function HistoryPage() {
  const { ready, meals } = useStore();

  const byDay = new Map<string, Meal[]>();
  for (const m of [...meals].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const list = byDay.get(m.day) ?? [];
    list.push(m);
    byDay.set(m.day, list);
  }
  const days = [...byDay.keys()].sort((a, b) => b.localeCompare(a));

  return (
    <>
      <header className="page-head">
        <h1 className="title">History</h1>
      </header>

      {ready && days.length === 0 && (
        <div className="empty card">
          <p className="empty-title">No meals yet</p>
          <p className="empty-sub">Meals you add will show up here, grouped by day.</p>
        </div>
      )}

      {days.map((day) => {
        const list = byDay.get(day)!;
        const t = sumMacros(list);
        return (
          <section key={day} className="card day-card">
            <div className="day-head">
              <h2 className="day-title">{formatDayLabel(day)}</h2>
              <span className="day-kcal">
                {t.kcal}
                <small> kcal</small>
              </span>
            </div>
            <p className="day-macros">
              Protein {Math.round(t.protein)} g · Carbs {Math.round(t.carbs)} g · Fat {Math.round(t.fat)} g
            </p>
            <ul className="meal-list">
              {list.map((m) => (
                <MealRow key={m.id} meal={m} />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
