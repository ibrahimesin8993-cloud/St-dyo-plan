export type Goal = "lose" | "healthier" | "muscle" | "track";
export type Activity = "sitting" | "walking" | "active";

export type Profile = {
  goal: Goal;
  activity: Activity;
  targetKcal: number;
};

export const GOALS: { id: Goal; label: string; hint: string }[] = [
  { id: "lose", label: "Lose weight", hint: "A gentle daily calorie deficit" },
  { id: "healthier", label: "Eat healthier", hint: "Balanced meals, steady energy" },
  { id: "muscle", label: "Build muscle", hint: "A little extra, more protein" },
  { id: "track", label: "Just track", hint: "See what you eat, no pressure" },
];

export const ACTIVITIES: { id: Activity; label: string; hint: string }[] = [
  { id: "sitting", label: "Mostly sitting", hint: "Desk work, little exercise" },
  { id: "walking", label: "Some walking", hint: "On your feet part of the day" },
  { id: "active", label: "Active most days", hint: "Workouts or a physical job" },
];

/** Simple daily target from the two answers (an average adult as the base). */
export function dailyTarget(goal: Goal, activity: Activity): number {
  const base = { sitting: 1900, walking: 2200, active: 2500 }[activity];
  const adjust = { lose: -400, healthier: 0, muscle: 300, track: 0 }[goal];
  return Math.round((base + adjust) / 50) * 50;
}

export const FREE_SCANS = 5;
