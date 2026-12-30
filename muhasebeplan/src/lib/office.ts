import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Kind } from "@/lib/util";

export type Office = {
  id: string; name: string; owner_id: string; kind: Kind; slug: string; phone: string | null; about: string | null; address: string | null; booking_enabled: boolean; work_start: string; work_end: string; work_days: number[];
  meeting_min: number; notice_hours: number; ahead_days: number; topics: string[]; fee_day: number; vat_rate: number; withhold_rate: number; payment_note: string | null; plan: string; trial_ends_at: string; paid_until: string | null;
};
export type Member = { user_id: string; name: string; role: "owner" | "uzman" | "staff"; meets: boolean };
export type DayOff = { id: string; name: string; starts: string; ends: string; official: boolean };
export type DutyType = { id: string; name: string; period: string; due_day: number; due_offset: number; last_offset: number | null; who: string; suggest: boolean; active: boolean; sort: number };
export type Client = {
  id: string; kind: "gercek" | "tuzel"; name: string; contact: string | null; phone: string | null; email: string | null; tax_no: string | null; tax_office: string | null; since: string; monthly_fee: number; withhold: boolean;
  doc_list: string[]; active: boolean; share_page: boolean; consent_at: string | null; source: string; note: string | null; token: string; created_at: string;
};
type Named = { clients: { name: string; contact?: string | null; phone?: string | null; token?: string; share_page?: boolean } | null };
export type Filing = Named & {
  id: string; client_id: string; duty_type_id: string | null; name: string; period: string; every: string; due_on: string; due_fixed: boolean; status: string; amount: number | null; pay_on: string | null; assignee: string | null; filed_at: string | null; told_at: string | null; note: string | null;
};
export type DocItem = Named & { id: string; client_id: string; period: string; name: string; sent_at: string | null; got_at: string | null };
export type Matter = Named & {
  id: string; client_id: string; kind: string; title: string; court: string | null; file_no: string | null; opponent: string | null; stage: string; recess: boolean; restricted: boolean; assignee: string | null; opened_on: string; created_at: string;
};
type OfMatter = { matters: { title: string; client_id: string; court: string | null; file_no: string | null; restricted: boolean; assignee: string | null; clients: { name: string; contact: string | null; phone: string | null; token: string; share_page: boolean } | null } | null };
export type Hearing = OfMatter & { id: string; matter_id: string; kind: string; starts_at: string; place: string | null; assignee: string | null; status: string; result: string | null; told_at: string | null };
export type Task = Named & { id: string; client_id: string | null; matter_id: string | null; kind: "sure" | "is"; title: string; due_on: string; basis: string | null; assignee: string | null; done_at: string | null; matters: { title: string } | null };
export type Meeting = { id: string; client_id: string | null; user_id: string; name: string; phone: string | null; topic: string | null; starts_at: string; minutes: number; status: string; source: string; note: string | null; token: string };
export type Charge = { id: string; client_id: string; matter_id: string | null; kind: string; title: string; period: string | null; amount: number; vat_rate: number; withhold_rate: number; total: number; due_on: string; receipt_no: string | null };
/** client_stats görünümünün satırı */
export type Stats = { client_id: string; active: boolean; billed: number; paid: number; balance: number; overdue: number; open_filings: number; next_due: string | null; missing_docs: number };

const WHO = "clients(name, contact, phone, token, share_page)";
export const FILING_Q = `*, ${WHO}`;
export const DOC_Q = `*, ${WHO}`;
export const HEARING_Q = `*, matters!inner(title, client_id, court, file_no, restricted, assignee, ${WHO})`;
export const TASK_Q = "*, clients(name), matters(title)";

/** Giriş yapmış kullanıcının bürosunu getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireOffice() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase.from("office_users").select("office_id, role, name").eq("user_id", user.id).limit(1).maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: office } = await supabase.from("offices").select("*").eq("id", link.office_id).single();
  if (!office) redirect("/kurulum");
  return { supabase, user, office: office as Office, owner: link.role === "owner", expert: link.role !== "staff", me: link.name as string };
}
export async function members(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.from("office_users").select("user_id, name, role, meets").order("name");
  return (data ?? []) as Member[];
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(r: Office) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(r.trial_ends_at).getTime() - now) / 864e5);
  const paid = r.paid_until ? new Date(r.paid_until).getTime() > now : false;
  return { active: paid || (r.plan === "trial" && trialLeft > 0), paid, trialLeft };
}

/** Sitenin adresi (müvekkile giden bağlantılar için) */
export async function siteUrl() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
