import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Salon = {
  id: string;
  name: string;
  owner_id: string;
  kind: "kuafor" | "berber" | "unisex";
  slug: string;
  booking_enabled: boolean;
  work_days: number[];
  work_start: string;
  work_end: string;
  loyalty_every: number;
  loyalty_reward: string;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};

export type Staff = {
  id: string; name: string; phone: string | null; commission: number; work_days: number[]; online: boolean; active: boolean;
};

export const KINDS: Record<Salon["kind"], string> = {
  kuafor: "Kadın kuaförü",
  berber: "Erkek berberi",
  unisex: "Kadın + erkek (unisex)",
};

/** Giriş yapmış kullanıcının salonunu getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireSalon() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase
    .from("salon_users")
    .select("salon_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: salon } = await supabase.from("salons").select("*").eq("id", link.salon_id).single();
  if (!salon) redirect("/kurulum");
  const role = link.role as "owner" | "calisan";
  return { supabase, user, salon: salon as Salon, role, owner: role === "owner" };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(c: Salon) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(c.trial_ends_at).getTime() - now) / 864e5);
  const paid = c.paid_until ? new Date(c.paid_until).getTime() > now : false;
  const active = paid || (c.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}

/**
 * Sadakat: her `every` ücretli ziyarette 1 hediye. Hediye olarak verilen randevular sayaçtan düşer.
 * visits: "geldi" durumundaki randevular.
 */
export function loyalty(every: number, visits: { reward: boolean }[]) {
  if (!every) return null;
  const paid = visits.filter((v) => !v.reward).length;
  const used = visits.filter((v) => v.reward).length;
  const earned = Math.floor(paid / every);
  return { paid, used, available: Math.max(earned - used, 0), progress: paid % every, every };
}
