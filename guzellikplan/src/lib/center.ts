import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Center = {
  id: string;
  name: string;
  owner_id: string;
  kind: "guzellik" | "lazer" | "cilt" | "diger";
  slug: string;
  booking_enabled: boolean;
  work_days: number[];
  work_start: string;
  work_end: string;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};

export const KINDS: Record<Center["kind"], string> = {
  guzellik: "Güzellik merkezi",
  lazer: "Lazer epilasyon merkezi",
  cilt: "Cilt bakım salonu",
  diger: "Diğer (kaş-kirpik, tırnak, spa)",
};

export type Room = { id: string; name: string; active: boolean };
export type Pkg = { id: string; customer_id: string; service_id: string | null; name: string; total_sessions: number; price: number; sold_on: string };

/** Giriş yapmış kullanıcının merkezini getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireCenter() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase
    .from("center_users")
    .select("center_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: center } = await supabase.from("centers").select("*").eq("id", link.center_id).single();
  if (!center) redirect("/kurulum");
  const role = link.role as "owner" | "expert" | "assistant";
  return { supabase, user, center: center as Center, role, expert: role !== "assistant" };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(c: Center) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(c.trial_ends_at).getTime() - now) / 864e5);
  const paid = c.paid_until ? new Date(c.paid_until).getTime() > now : false;
  const active = paid || (c.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}

/** Paket başına kullanılan seans: yalnızca "geldi" olan randevular düşer */
export function packageUsage(pkgs: Pkg[], appts: { package_id: string | null; status: string }[]) {
  const used = new Map<string, number>();
  const booked = new Map<string, number>();
  appts.forEach((a) => {
    if (!a.package_id) return;
    if (a.status === "geldi") used.set(a.package_id, (used.get(a.package_id) || 0) + 1);
    if (a.status === "planli" || a.status === "talep") booked.set(a.package_id, (booked.get(a.package_id) || 0) + 1);
  });
  return pkgs.map((p) => {
    const u = used.get(p.id) || 0;
    const b = booked.get(p.id) || 0;
    return { ...p, used: u, booked: b, left: Math.max(0, p.total_sessions - u) };
  });
}
