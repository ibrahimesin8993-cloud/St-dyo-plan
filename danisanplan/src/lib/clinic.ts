import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Clinic = {
  id: string;
  name: string;
  owner_id: string;
  profession: "diyetisyen" | "psikolog" | "fizyoterapist" | "diger";
  slug: string;
  booking_enabled: boolean;
  work_days: number[];
  work_start: string;
  work_end: string;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};

export const PROFESSIONS: Record<Clinic["profession"], string> = {
  diyetisyen: "Diyetisyen",
  psikolog: "Psikolog / Psikolojik danışman",
  fizyoterapist: "Fizyoterapist",
  diger: "Diğer danışmanlık",
};

/** Ölçüm (kilo, bel, yağ oranı) bölümü bu meslekte gösterilsin mi? */
export const showMeasurements = (p: Clinic["profession"]) => p !== "psikolog";

/** Giriş yapmış kullanıcının ofisini getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireClinic() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase
    .from("clinic_users")
    .select("clinic_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: clinic } = await supabase.from("clinics").select("*").eq("id", link.clinic_id).single();
  if (!clinic) redirect("/kurulum");
  const role = link.role as "owner" | "expert" | "assistant";
  return { supabase, user, clinic: clinic as Clinic, role, expert: role !== "assistant" };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(c: Clinic) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(c.trial_ends_at).getTime() - now) / 864e5);
  const paid = c.paid_until ? new Date(c.paid_until).getTime() > now : false;
  const active = paid || (c.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}
