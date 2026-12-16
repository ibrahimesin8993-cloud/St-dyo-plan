import type { EstimateResponse, ImageStats } from "./types";

export class OfflineError extends Error {}

/** Sends the photo to the server for an estimate. Throws OfflineError when there is no connection. */
export async function estimateMeal(photo: string, stats: ImageStats): Promise<EstimateResponse> {
  if (typeof navigator !== "undefined" && !navigator.onLine) throw new OfflineError();
  let res: Response;
  try {
    res = await fetch("/api/estimate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ photo, stats }),
    });
  } catch {
    throw new OfflineError();
  }
  if (!res.ok) return { ok: false, reason: "error" };
  return (await res.json()) as EstimateResponse;
}
