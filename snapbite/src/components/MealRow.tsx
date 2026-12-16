/* eslint-disable @next/next/no-img-element */
import { formatTime } from "@/lib/date";
import type { Meal } from "@/lib/types";

export function MealRow({ meal }: { meal: Meal }) {
  return (
    <li className="meal-row">
      <img src={meal.thumb} alt="" className="meal-thumb" />
      <div className="meal-info">
        <span className="meal-name">{meal.dish}</span>
        <span className="meal-sub">{formatTime(meal.createdAt)}</span>
      </div>
      <span className="meal-kcal">
        {meal.kcal}
        <small> kcal</small>
      </span>
    </li>
  );
}
