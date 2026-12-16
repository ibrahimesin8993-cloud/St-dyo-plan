import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Studio = {
  id: string;
  name: string;
  owner_id: string;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};

/** Giriş yapmış kullanıcının stüdyosunu getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireStudio() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase
    .from("studio_users")
    .select("studio_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: studio } = await supabase.from("studios").select("*").eq("id", link.studio_id).single();
  if (!studio) redirect("/kurulum");
  return { supabase, user, studio: studio as Studio, role: link.role as string };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(studio: Studio) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(studio.trial_ends_at).getTime() - now) / 864e5);
  const paid = studio.paid_until ? new Date(studio.paid_until).getTime() > now : false;
  const active = paid || (studio.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}
