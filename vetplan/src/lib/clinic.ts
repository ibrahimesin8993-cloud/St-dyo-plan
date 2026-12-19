import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Clinic = {
  id: string;
  name: string;
  owner_id: string;
  kind: "veteriner" | "pet_kuafor" | "karma";
  slug: string;
  phone: string | null;
  booking_enabled: boolean;
  work_days: number[];
  work_start: string;
  work_end: string;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};

export const KINDS: Record<Clinic["kind"], string> = {
  veteriner: "Veteriner kliniği / muayenehane",
  pet_kuafor: "Pet kuaför",
  karma: "Veteriner + pet kuaför",
};

export const SPECIES: Record<string, string> = {
  kedi: "Kedi",
  kopek: "Köpek",
  kus: "Kuş",
  tavsan: "Tavşan",
  kemirgen: "Kemirgen (hamster, ginepig...)",
  surungen: "Sürüngen",
  diger: "Diğer",
};
export const SPECIES_ICON: Record<string, string> = {
  kedi: "🐈", kopek: "🐕", kus: "🐦", tavsan: "🐇", kemirgen: "🐹", surungen: "🦎", diger: "🐾",
};

export const LANES: Record<string, string> = { hekim: "Hekim / muayene", kuafor: "Kuaför / bakım" };

export type Pet = {
  id: string; client_id: string; name: string; species: string; breed: string | null; sex: string | null;
  neutered: boolean; birth_date: string | null; color: string | null; microchip: string | null; note: string | null; deceased: boolean;
};

/** Giriş yapmış kullanıcının kliniğini getirir; yoksa uygun sayfaya yönlendirir. */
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
  const role = link.role as "owner" | "vet" | "assistant";
  return { supabase, user, clinic: clinic as Clinic, role, vet: role !== "assistant" };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(c: Clinic) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(c.trial_ends_at).getTime() - now) / 864e5);
  const paid = c.paid_until ? new Date(c.paid_until).getTime() > now : false;
  const active = paid || (c.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}
