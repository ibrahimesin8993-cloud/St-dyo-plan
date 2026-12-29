import type { Leave, Resource, Shoot } from "@/lib/studio";
import { localDate, span } from "@/lib/util";

/** Kişi ve salonların bu saatteki uygunluğu: dolu ya da izinli olan nedeni ile döner */
export function crewBusy(x: { id?: string; starts_at: string; minutes: number }, all: Resource[], shoots: Pick<Shoot, "id" | "starts_at" | "minutes" | "busy_until" | "status" | "shoot_crew">[], leaves: Leave[], gap: number) {
  const a = new Date(x.starts_at).getTime(), b = a + (x.minutes + gap) * 6e4, d = localDate(x.starts_at);
  return new Map(all.map((r) => {
    if (leaves.some((l) => (l.resource_id === null || l.resource_id === r.id) && l.starts <= d && l.ends >= d)) return [r.id, "izinli"];
    const o = shoots.find((y) => y.id !== x.id && ["talep", "planli"].includes(y.status) && y.shoot_crew.some((c) => c.resource_id === r.id) && new Date(y.starts_at).getTime() < b && new Date(y.busy_until).getTime() > a);
    return [r.id, o ? `dolu ${span(o.starts_at, o.minutes)}` : ""];
  }));
}
