export type Macros = { protein: number; carbs: number; fat: number };

/** What the estimator returns for one photo. */
export type Estimate = {
  dish: string;
  portion: string;
  kcal: number;
  macros: Macros;
  tip: string;
};

export type EstimateResponse =
  | { ok: true; estimate: Estimate }
  | { ok: false; reason: "unrecognized" | "error" };

/** A meal saved to a day. */
export type Meal = Estimate & {
  id: string;
  /** Local date key, YYYY-MM-DD */
  day: string;
  /** ISO timestamp */
  createdAt: string;
  /** Small JPEG data URL for the list */
  thumb: string;
};

/** A photo taken offline, waiting to be estimated and saved. */
export type PendingMeal = {
  id: string;
  day: string;
  createdAt: string;
  photo: string;
  thumb: string;
  stats: ImageStats;
};

export type ImageStats = { brightness: number; contrast: number };
