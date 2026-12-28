import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Kind } from "@/lib/util";

export type Firm = {
  id: string; name: string; owner_id: string; kind: Kind; slug: string; phone: string | null; about: string | null; office: string | null; tax_info: string | null; districts: string | null;
  booking_enabled: boolean; auto_confirm: boolean; work_start: string; work_end: string; work_days: number[]; travel_min: number; notice_hours: number; ahead_days: number; cancel_hours: number;
  quote_days: number; warranty_months: number; vat: number; quote_terms: string | null; payment_note: string | null; plan: string; trial_ends_at: string; paid_until: string | null;
};
export type Team = { id: string; name: string; members: string | null; phone: string | null; online: boolean; active: boolean; sort: number; token: string };
export type Leave = { id: string; team_id: string | null; starts: string; ends: string; note: string | null };
export type Service = {
  id: string; name: string; pricing: string; price: number; minutes: number; warranty_months: number; checklist: string[]; info: string | null; online: boolean; active: boolean; sort: number;
};
export type Material = { id: string; name: string; unit: string; cost: number; price: number; min_stock: number; warranty_months: number; active: boolean };
/** material_stock görünümünün satırı */
export type Stock = { material_id: string; stock: number; reserved: number; free: number; missing: number };
export type Address = { id: string; customer_id: string; label: string; district: string | null; address: string; entry_note: string | null; note: string | null; active: boolean };
export type Device = { id: string; customer_id: string; address_id: string; name: string; serial: string | null; every_months: number | null; last_done: string; active: boolean };
/** device_due görünümünün satırı */
export type Due = { device_id: string; customer_id: string; active: boolean; last_done: string; due: string | null; planned: boolean };
/** Teklif ya da iş kalemi */
export type Item = {
  id?: string; kind: string; material_id: string | null; name: string; qty: number; unit: string; price: number; cost: number; warranty_months: number; serial?: string | null; by_team?: boolean;
};
export type Quote = {
  id: string; customer_id: string; address_id: string; no: number; title: string; status: string; vat: number; discount: number; valid_until: string; warranty_months: number; days: number; note: string | null;
  sent_at: string | null; answered_at: string | null; answer_name: string | null; answer_note: string | null; answered_by: string | null; token: string; created_at: string;
  customers: { name: string; phone: string | null } | null;
  addresses: { label: string; district: string | null; address: string } | null;
};
export const QUOTE = "*, customers(name, phone), addresses(label, district, address)";
/** quote_totals görünümünün satırı */
export type QTotals = { quote_id: string; sub: number; total: number; cost: number; paid: number; job_id: string | null };
export type Job = {
  id: string; customer_id: string; address_id: string; team_id: string | null; service_id: string | null; quote_id: string | null; device_id: string | null; warranty_of: string | null; title: string;
  starts_at: string; minutes: number; days: number; last_day: string; busy_until: string; status: string; source: string; vat: number; discount: number; warranty_months: number; checklist: string[]; done: number[];
  note: string | null; report: string | null; cancelled_by: string | null; started_at: string | null; finished_at: string | null; rating: number | null; rating_note: string | null; claim_at: string | null; claim_note: string | null;
  token: string; created_at: string;
  customers: { name: string; phone: string | null } | null;
  addresses: { label: string; district: string | null; address: string } | null;
  job_items: { qty: number; price: number }[];
};
/** İşi müşterisi, adresi ve kalem tutarlarıyla birlikte okumak için select metni */
export const JOB = "*, customers(name, phone), addresses(label, district, address), job_items(qty, price)";
/** job_totals görünümünün satırı */
export type Totals = { job_id: string; status: string; finished_day: string | null; sub: number; total: number; cost: number; paid: number };
/** customer_stats görünümünün satırı */
export type Stats = { customer_id: string; jobs: number; last_job: string | null; next_job: string | null; rating: number | null; billed: number; paid: number; balance: number; open_quotes: number };
/** warranties görünümünün satırı */
export type Warranty = { job_id: string; item_id: string | null; customer_id: string; address_id: string; kind: string; name: string; serial: string | null; starts: string; months: number; until: string };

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
