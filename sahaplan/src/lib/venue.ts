import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Venue = {
  id: string;
  name: string;
  owner_id: string;
  kind: "halisaha" | "tenis" | "padel" | "karma";
  slug: string;
  booking_enabled: boolean;
  open_days: number[];
  open_from: number;
  open_to: number;
  deposit: number;
  deposit_note: string | null;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};

export type Field = {
  id: string; name: string; sport: string; slot_minutes: number; price: number;
  peak_price: number | null; peak_from: number; online?: boolean; active?: boolean; sort?: number;
};

export const KINDS: Record<Venue["kind"], string> = {
  halisaha: "Halı saha",
  tenis: "Tenis kortu",
  padel: "Padel kortu",
  karma: "Karma spor tesisi",
};

export const SPORTS: Record<string, string> = {
  futbol: "Futbol (halı saha)",
  tenis: "Tenis",
  padel: "Padel",
  basketbol: "Basketbol",
  voleybol: "Voleybol",
  diger: "Diğer",
};

/** Saatine göre seans fiyatı (akşam / ışıklı fiyat). hour: 0-23 */
export function priceAt(f: Pick<Field, "price" | "peak_price" | "peak_from">, hour: number): number {
  return f.peak_price != null && hour >= f.peak_from ? Number(f.peak_price) : Number(f.price);
}

/** Giriş yapmış kullanıcının tesisini getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireVenue() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase
    .from("venue_users")
    .select("venue_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: venue } = await supabase.from("venues").select("*").eq("id", link.venue_id).single();
  if (!venue) redirect("/kurulum");
  const role = link.role as "owner" | "staff";
  return { supabase, user, venue: venue as Venue, role, owner: role === "owner" };
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(v: Venue) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(v.trial_ends_at).getTime() - now) / 864e5);
  const paid = v.paid_until ? new Date(v.paid_until).getTime() > now : false;
  const active = paid || (v.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}
