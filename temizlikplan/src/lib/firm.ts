import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Kind } from "@/lib/util";

export type Firm = {
  id: string; name: string; owner_id: string; kind: Kind; slug: string; phone: string | null; about: string | null; districts: string | null;
  booking_enabled: boolean; auto_confirm: boolean; work_start: string; work_end: string; work_days: number[]; travel_min: number; notice_hours: number; ahead_days: number; cancel_hours: number;
  payment_note: string | null; plan: string; trial_ends_at: string; paid_until: string | null;
};
export type Team = { id: string; name: string; members: string | null; phone: string | null; online: boolean; active: boolean; sort: number; token: string };
export type Leave = { id: string; team_id: string | null; starts: string; ends: string; note: string | null };
export type Service = {
  id: string; name: string; unit: string; price: number; min_price: number; minutes: number; unit_minutes: number; checklist: string[]; info: string | null; online: boolean; active: boolean; sort: number;
};
export type Address = { id: string; customer_id: string; label: string; district: string | null; address: string; size_note: string | null; entry_note: string | null; note: string | null; active: boolean };
export type Plan = {
  id: string; customer_id: string; address_id: string; team_id: string | null; service_id: string | null; title: string; weekdays: number[]; every_weeks: number; time: string; minutes: number; price: number;
  starts_on: string; ends_on: string | null; active: boolean; note: string | null;
};
export type Job = {
  id: string; customer_id: string; address_id: string; team_id: string | null; service_id: string | null; plan_id: string | null; plan_date: string | null; title: string; qty: number;
  starts_at: string; minutes: number; busy_until: string; status: string; source: string; price: number; extra: number; extra_note: string | null; checklist: string[]; done: number[]; note: string | null;
  cancelled_by: string | null; started_at: string | null; finished_at: string | null; rating: number | null; rating_note: string | null; token: string; created_at: string;
  customers: { name: string; phone: string | null } | null;
  addresses: { label: string; district: string | null; address: string; size_note: string | null } | null;
  services: { unit: string } | null;
};
/** İşi müşterisi ve adresiyle birlikte okumak için select metni */
export const JOB = "*, customers(name, phone), addresses(label, district, address, size_note), services(unit)";
/** job_totals görünümünün satırı */
export type Totals = { job_id: string; total: number; paid: number };
/** customer_stats görünümünün satırı */
export type Stats = { customer_id: string; jobs: number; last_job: string | null; next_job: string | null; rating: number | null; billed: number; paid: number; balance: number; periodic: boolean };

/** Giriş yapmış kullanıcının firmasını getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireFirm() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase.from("firm_users").select("firm_id, role").eq("user_id", user.id).limit(1).maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: firm } = await supabase.from("firms").select("*").eq("id", link.firm_id).single();
  if (!firm) redirect("/kurulum");
  return { supabase, user, firm: firm as Firm, owner: link.role === "owner" };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(r: Firm) {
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
