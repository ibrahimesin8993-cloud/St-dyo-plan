import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type School = {
  id: string;
  name: string;
  owner_id: string;
  slug: string;
  phone: string | null;
  city: string | null;
  booking_enabled: boolean;
  work_days: number[];
  open_from: number;
  open_to: number;
  extra_price: number;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};
export type Role = "owner" | "staff" | "instructor";

/** student_summary görünümünün satırı */
export type Summary = {
  student_id: string; done: number; planned: number; night: number; extra_done: number;
  theory_passed: boolean; drive_passed: boolean; theory_used: number; drive_used: number;
  docs: number; total: number; due: number; paid: number; overdue: number;
};

/** Giriş yapmış kullanıcının kursunu getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireSchool() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase
    .from("school_users")
    .select("school_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: school } = await supabase.from("schools").select("*").eq("id", link.school_id).single();
  if (!school) redirect("/kurulum");
  const role = link.role as Role;
  return { supabase, user, school: school as School, role, owner: role === "owner", office: role !== "instructor" };
}

/** Yalnızca büro (kurucu / büro personeli) görebilir; usta öğretici panele döner. */
export async function requireOffice() {
  const c = await requireSchool();
  if (!c.office) redirect("/app?m=" + encodeURIComponent("Bu sayfayı yalnızca büro görebilir"));
  return c;
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(c: School) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(c.trial_ends_at).getTime() - now) / 864e5);
  const paid = c.paid_until ? new Date(c.paid_until).getTime() > now : false;
  const active = paid || (c.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}
