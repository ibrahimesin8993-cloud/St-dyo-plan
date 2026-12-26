import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Kind } from "@/lib/util";

export type Inn = {
  id: string; name: string; owner_id: string; kind: Kind; slug: string; phone: string | null; address: string | null; about: string | null;
  booking_enabled: boolean; auto_confirm: boolean; check_in_time: string; check_out_time: string; min_nights: number; ahead_days: number;
  deposit_pct: number; hold_hours: number; cancel_days: number; deposit_note: string | null; arrival_note: string | null; id_keep_days: number;
  plan: string; trial_ends_at: string; paid_until: string | null;
};
export type Room = { id: string; name: string; kind: string; capacity: number; price: number; weekend_price: number | null; info: string | null; online: boolean; active: boolean; clean: boolean; sort: number };
export type Season = { id: string; name: string; starts: string; ends: string; pct: number; min_nights: number };
export type Reservation = {
  id: string; customer_id: string | null; guest_name: string | null; check_in: string; check_out: string; adults: number; children: number; status: string; source: string;
  price: number; deposit: number; hold_until: string | null; arrival: string | null; note: string | null; cancelled_by: string | null; keep_deposit: boolean;
  entered_at: string | null; left_at: string | null; token: string; created_at: string;
  customers: { name: string; phone: string | null } | null;
  reservation_rooms: { room_id: string }[];
};
/** Rezervasyonu misafiri ve odalarıyla birlikte okumak için select metni */
export const RES = "*, customers(name, phone), reservation_rooms(room_id)";
/** reservation_totals görünümünün satırı */
export type Totals = { reservation_id: string; total: number; paid: number; deposit_paid: number; guests: number; reported: number };
/** customer_stats görünümünün satırı */
export type Stats = { customer_id: string; stays: number; nights: number; noshows: number; cancels: number; last_out: string | null; next_in: string | null; paid: number; charged: number; balance: number };
export type Guest = {
  id: string; reservation_id: string; room_id: string | null; name: string; nationality: string; doc_kind: string; doc_no: string | null; birth_date: string | null;
  seen: boolean; kbs_in_at: string | null; kbs_out_at: string | null; source: string;
};
export type Quote = { room_id: string; free: boolean; price: number };

/** Giriş yapmış kullanıcının tesisini getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireInn() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase.from("inn_users").select("inn_id, role").eq("user_id", user.id).limit(1).maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: inn } = await supabase.from("inns").select("*").eq("id", link.inn_id).single();
  if (!inn) redirect("/kurulum");
  return { supabase, user, inn: inn as Inn, owner: link.role === "owner" };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(r: Inn) {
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
