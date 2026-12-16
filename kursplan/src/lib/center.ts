import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Center = {
  id: string;
  name: string;
  owner_id: string;
  kind: "kurs" | "etut" | "dil" | "muzik" | "ozel_ders" | "diger";
  slug: string;
  phone: string | null;
  city: string | null;
  booking_enabled: boolean;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};

export type Group = {
  id: string; name: string; subject: string | null; teacher: string | null; days: number[];
  start_time: string; end_time: string; capacity: number; monthly_fee: number; online: boolean; active: boolean;
};

export const KINDS: Record<Center["kind"], string> = {
  kurs: "Kurs merkezi / dershane",
  etut: "Etüt merkezi",
  dil: "Yabancı dil kursu",
  muzik: "Müzik, sanat, spor kursu",
  ozel_ders: "Özel ders (bireysel öğretmen)",
  diger: "Diğer eğitim",
};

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
  const role = link.role as "owner" | "teacher" | "assistant";
  return { supabase, user, center: center as Center, role };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(c: Center) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(c.trial_ends_at).getTime() - now) / 864e5);
  const paid = c.paid_until ? new Date(c.paid_until).getTime() > now : false;
  const active = paid || (c.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}
