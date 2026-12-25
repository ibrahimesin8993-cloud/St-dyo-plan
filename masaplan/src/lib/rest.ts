import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Kind } from "@/lib/util";

export type Restaurant = {
  id: string; name: string; owner_id: string; kind: Kind; slug: string; phone: string | null; address: string | null;
  booking_enabled: boolean; open_days: number[]; open_from: number; open_to: number; last_before: number;
  stay_minutes: number; grace_minutes: number; max_party: number; pace: number | null; auto_confirm: boolean; cancel_hours: number; noshow_limit: number;
  deposit_from: number | null; deposit_per: number; deposit_note: string | null;
  plan: string; trial_ends_at: string; paid_until: string | null;
};
export type Table = { id: string; name: string; area: string; seats: number; min_party: number; online: boolean; active: boolean; sort: number };
export type Reservation = {
  id: string; customer_id: string | null; guest_name: string | null; day: string; starts_at: string; ends_at: string; party: number; area: string | null;
  occasion: string | null; note: string | null; status: string; source: string; confirmed_at: string | null; seated_at: string | null; cancelled_by: string | null;
  deposit: number; total: number | null; token: string; created_at: string;
  customers: { name: string; phone: string | null } | null;
  reservation_tables: { table_id: string }[];
};
/** Rezervasyonu misafiri ve masalarıyla birlikte okumak için select metni */
export const RES = "*, customers(name, phone), reservation_tables(table_id)";
/** customer_stats görünümünün satırı */
export type Stats = {
  customer_id: string; visits: number; noshows: number; noshows_year: number; cancels: number; guests: number;
  last_visit: string | null; last_noshow: string | null; next_at: string | null; paid: number; charged: number; balance: number;
};

/** Giriş yapmış kullanıcının işletmesini getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireRestaurant() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase.from("restaurant_users").select("restaurant_id, role").eq("user_id", user.id).limit(1).maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: rest } = await supabase.from("restaurants").select("*").eq("id", link.restaurant_id).single();
  if (!rest) redirect("/kurulum");
  return { supabase, user, rest: rest as Restaurant, owner: link.role === "owner" };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(r: Restaurant) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(r.trial_ends_at).getTime() - now) / 864e5);
  const paid = r.paid_until ? new Date(r.paid_until).getTime() > now : false;
  return { active: paid || (r.plan === "trial" && trialLeft > 0), paid, trialLeft };
}

/** Sitenin adresi (misafire giden bağlantılar için) */
export async function siteUrl() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
