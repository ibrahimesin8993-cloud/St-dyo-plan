import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Shop = {
  id: string;
  name: string;
  owner_id: string;
  kind: "oto_servis" | "lastikci" | "oto_yikama" | "karma";
  slug: string;
  phone: string | null;
  bays: number;
  booking_enabled: boolean;
  work_days: number[];
  work_start: string;
  work_end: string;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};

export const KINDS: Record<Shop["kind"], string> = {
  oto_servis: "Oto servis / tamirhane",
  lastikci: "Lastikçi / rot-balans",
  oto_yikama: "Oto yıkama / detaylı temizlik",
  karma: "Karma (servis + lastik + yıkama)",
};

/** "Lift", "kanal" veya "yıkama alanı": işletme türüne göre aynı anda çalışılan yerin adı */
export const bayName = (k: Shop["kind"]) => (k === "oto_yikama" ? "Yıkama alanı" : k === "lastikci" ? "Kanal" : "Lift");

export const ROLES = { owner: "Hesap sahibi", usta: "Usta", danisma: "Danışma" } as const;

/** Giriş yapmış kullanıcının işletmesini getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireShop() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase
    .from("shop_users")
    .select("shop_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: shop } = await supabase.from("shops").select("*").eq("id", link.shop_id).single();
  if (!shop) redirect("/kurulum");
  const role = link.role as keyof typeof ROLES;
  return { supabase, user, shop: shop as Shop, role };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(s: Shop) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(s.trial_ends_at).getTime() - now) / 864e5);
  const paid = s.paid_until ? new Date(s.paid_until).getTime() > now : false;
  const active = paid || (s.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}
