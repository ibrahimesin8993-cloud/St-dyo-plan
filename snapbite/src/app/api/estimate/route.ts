import { NextResponse } from "next/server";
import type { Estimate, EstimateResponse, ImageStats } from "@/lib/types";

/**
 * Meal estimate endpoint.
 *
 * DEMO MODE: until the AI provider is connected (spec part 2), this returns a
 * realistic sample estimate chosen from the photo, so the whole flow can be
 * tried end to end. Replace `demoEstimate` with the real AI call.
 */

const SAMPLES: Estimate[] = [
  {
    dish: "Grilled chicken salad",
    portion: "1 large bowl, about 350 g",
    kcal: 420,
    macros: { protein: 38, carbs: 14, fat: 24 },
    tip: "Ask for the dressing on the side to save about 100 kcal.",
  },
  {
    dish: "Spaghetti bolognese",
    portion: "1 plate, about 400 g",
    kcal: 640,
    macros: { protein: 30, carbs: 82, fat: 20 },
    tip: "Add a side salad and make the pasta portion a little smaller.",
  },
  {
    dish: "Avocado toast with egg",
    portion: "2 slices, about 250 g",
    kcal: 480,
    macros: { protein: 19, carbs: 38, fat: 28 },
    tip: "Choose whole grain bread for more fiber and longer fullness.",
  },
  {
    dish: "Chicken rice bowl",
    portion: "1 bowl, about 300 g",
    kcal: 520,
    macros: { protein: 34, carbs: 62, fat: 14 },
    tip: "Swap half the rice for vegetables to cut about 120 kcal.",
  },
  {
    dish: "Greek yogurt with berries",
    portion: "1 cup, about 220 g",
    kcal: 230,
    macros: { protein: 18, carbs: 26, fat: 6 },
    tip: "Top with a few nuts instead of granola to keep sugar low.",
  },
  {
    dish: "Cheeseburger with fries",
    portion: "1 burger and medium fries, about 380 g",
    kcal: 980,
    macros: { protein: 36, carbs: 96, fat: 50 },
    tip: "Share the fries or swap them for a side salad.",
  },
  {
    dish: "Salmon with vegetables",
    portion: "1 plate, about 320 g",
    kcal: 510,
    macros: { protein: 40, carbs: 18, fat: 30 },
    tip: "Great balance. Add a small portion of whole grains for lasting energy.",
  },
  {
    dish: "Margherita pizza",
    portion: "2 slices, about 220 g",
    kcal: 560,
    macros: { protein: 24, carbs: 66, fat: 22 },
    tip: "Pair it with a green salad and stop at two slices.",
  },
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 97) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function demoEstimate(photo: string, stats: ImageStats): EstimateResponse {
  // Too dark, too bright or almost a single colour: treat as an unclear photo.
  if (stats.brightness < 35 || stats.brightness > 245 || stats.contrast < 12) {
    return { ok: false, reason: "unrecognized" };
  }
  return { ok: true, estimate: SAMPLES[hash(photo) % SAMPLES.length] };
}

export async function POST(req: Request) {
  let body: { photo?: unknown; stats?: Partial<ImageStats> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "error" } satisfies EstimateResponse, { status: 400 });
  }
  const photo = typeof body.photo === "string" ? body.photo : "";
  if (!photo.startsWith("data:image/") || photo.length > 4_000_000) {
    return NextResponse.json({ ok: false, reason: "error" } satisfies EstimateResponse, { status: 400 });
  }
  const stats: ImageStats = {
    brightness: Number(body.stats?.brightness ?? 128),
    contrast: Number(body.stats?.contrast ?? 50),
  };

  // Short pause so the "Estimating..." state is visible in demo mode.
  await new Promise((r) => setTimeout(r, 1200));
  return NextResponse.json(demoEstimate(photo, stats));
}
