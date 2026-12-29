import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Kind } from "@/lib/util";

export type Studio = {
  id: string; name: string; owner_id: string; kind: Kind; slug: string; phone: string | null; about: string | null; address: string | null; booking_enabled: boolean; work_start: string; work_end: string; work_days: number[];
  gap_min: number; notice_hours: number; ahead_days: number; hold_hours: number; extra_photo_price: number; terms: string | null; payment_note: string | null; plan: string; trial_ends_at: string; paid_until: string | null;
};
/** Ekipteki kişi ya da stüdyo salonu */
export type Resource = { id: string; kind: "kisi" | "salon"; name: string; job: string | null; phone: string | null; fee: number; online: boolean; active: boolean; sort: number; token: string };
export type Leave = { id: string; resource_id: string | null; starts: string; ends: string; note: string | null };
export type Package = {
  id: string; name: string; price: number; deposit: number; cost: number; minutes: number; people: number; needs_room: boolean; includes: string[]; checklist: string[]; select_limit: number; has_print: boolean;
  delivery_days: number; info: string | null; online: boolean; active: boolean; sort: number;
};
export type Crew = { resource_id: string; fee: number; fee_paid_at: string | null };
export type Shoot = {
  id: string; customer_id: string; package_id: string | null; title: string; starts_at: string; minutes: number; busy_until: string; place: string | null; needs_room: boolean; people: number; status: string; source: string;
  hold_until: string | null; cancelled_by: string | null; price: number; discount: number; deposit: number; cost: number; includes: string[]; checklist: string[]; done: number[]; note: string | null;
  agreed_at: string | null; agreed_name: string | null; agreed_total: number | null; agreed_terms: string | null; stage: string; stage_at: string; delivery_days: number; due_on: string | null; has_print: boolean;
  gallery_url: string | null; delivery_url: string | null; select_limit: number; extra_price: number; selected: string[]; selected_note: string | null; selected_at: string | null; delivered_at: string | null;
  share_ok: boolean | null; share_at: string | null; rating: number | null; rating_note: string | null; token: string; created_at: string;
  customers: { name: string; partner: string | null; phone: string | null } | null;
  shoot_crew: Crew[];
};
/** Çekimi müşterisi ve ekibiyle birlikte okumak için select metni */
export const SHOOT = "*, customers(name, partner, phone), shoot_crew(resource_id, fee, fee_paid_at)";
/** shoot_totals görünümünün satırı */
export type Totals = { shoot_id: string; customer_id: string; status: string; day: string; total: number; paid: number; due: number; cost: number; fees: number; people: number; rooms: number; crew_missing: boolean };
/** customer_stats görünümünün satırı */
export type Stats = { customer_id: string; shoots: number; last_shoot: string | null; next_shoot: string | null; open_deliveries: number; billed: number; paid: number; balance: number };

/** Giriş yapmış kullanıcının stüdyosunu getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireStudio() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase.from("studio_users").select("studio_id, role").eq("user_id", user.id).limit(1).maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: studio } = await supabase.from("studios").select("*").eq("id", link.studio_id).single();
  if (!studio) redirect("/kurulum");
  return { supabase, user, studio: studio as Studio, owner: link.role === "owner" };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(r: Studio) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(r.trial_ends_at).getTime() - now) / 864e5);
  const paid = r.paid_until ? new Date(r.paid_until).getTime() > now : false;
  return { active: paid || (r.plan === "trial" && trialLeft > 0), paid, trialLeft };
}

/** Sitenin adresi (müşteriye ve ekibe giden bağlantılar için) */
export async function siteUrl() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
