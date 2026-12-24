import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Office = {
  id: string; name: string; owner_id: string; slug: string; phone: string | null; city: string | null; license_no: string | null;
  booking_enabled: boolean; sale_fee_pct: number; rent_fee_months: number;
  plan: string; trial_ends_at: string; paid_until: string | null;
};
export type Role = "owner" | "staff" | "agent";
export type Agent = { id: string; name: string; phone: string | null; active: boolean };
export type Customer = {
  id: string; agent_id: string | null; name: string; phone: string | null; email: string | null; consent_at: string | null;
  source: string; note: string | null; created_at: string;
};
export type Listing = {
  id: string; no: number; agent_id: string | null; kind: string; type: string; title: string; city: string; district: string; neighborhood: string | null;
  block_no: string | null; parcel_no: string | null; rooms: string | null; m2: number | null; floor: string | null; building_age: number | null;
  dues: number | null; price: number; prev_price: number | null; price_changed_at: string | null; description: string | null; link: string | null;
  status: string; auth_end: string | null; online: boolean; created_at: string;
};
export type Demand = {
  id: string; customer_id: string; kind: string; type: string | null; areas: string[]; rooms: string[]; min_price: number | null; max_price: number | null;
  min_m2: number | null; note: string | null; status: string; source: string; created_at: string;
};
export type Viewing = {
  id: string; listing_id: string; customer_id: string; agent_id: string | null; starts_at: string; minutes: number; ends_at: string; status: string;
  interest: string | null; feedback: string | null; signed_at: string | null; source: string; created_at: string;
};
/** matches görünümünün satırı */
export type Match = {
  demand_id: string; customer_id: string; customer_name: string; customer_phone: string | null; demand_at: string;
  listing_id: string; no: number; title: string; kind: string; type: string; district: string; neighborhood: string | null; rooms: string | null; m2: number | null;
  price: number; prev_price: number | null; price_changed_at: string | null; listing_at: string;
  over_pct: number; small: boolean; offer_id: string | null; offer_status: string | null;
};
/** deal_summary görünümünün satırı */
export type Deal = {
  id: string; listing_id: string; customer_id: string | null; owner_id: string | null; agent_id: string | null; kind: string; price: number; date: string;
  fee_owner: number; fee_buyer: number; vat_rate: number; agent_rate: number; no: number; title: string;
  buyer_name: string | null; buyer_phone: string | null; owner_name: string | null; owner_phone: string | null; agent_name: string | null;
  fee: number; agent_share: number; owner_due: number; buyer_due: number; owner_paid: number; buyer_paid: number;
};

/** Giriş yapmış kullanıcının ofisini getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireOffice() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase.from("office_users").select("office_id, role, agent_id").eq("user_id", user.id).limit(1).maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: office } = await supabase.from("offices").select("*").eq("id", link.office_id).single();
  if (!office) redirect("/kurulum");
  const role = link.role as Role;
  return {
    supabase, user, office: office as Office, role, owner: role === "owner",
    admin: role !== "agent", // ofis sahibi ve yönetici her kaydı görür
    me: link.agent_id as string | null, // kullanıcının danışman kaydı
  };
}

/** Yalnızca yönetim (ofis sahibi, yönetici) görebilir; danışman panele döner. */
export async function requireAdmin() {
  const c = await requireOffice();
  if (!c.admin) redirect("/app?m=" + encodeURIComponent("Bu sayfayı yalnızca ofis yönetimi görebilir"));
  return c;
}

/** Abonelik durumu: deneme süresi veya ödenmiş dönem devam ediyor mu? */
export function access(c: Office) {
  const now = Date.now();
  const trialLeft = Math.ceil((new Date(c.trial_ends_at).getTime() - now) / 864e5);
  const paid = c.paid_until ? new Date(c.paid_until).getTime() > now : false;
  const active = paid || (c.plan === "trial" && trialLeft > 0);
  return { active, paid, trialLeft };
}
