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
  show_fees: boolean;
  work_days: number[];
  due_day: number;
  plan: string;
  trial_ends_at: string;
  paid_until: string | null;
};
export type Role = "owner" | "staff" | "teacher";

/** child_summary görünümünün satırı */
export type Summary = {
  child_id: string; class_id: string | null; name: string; birth_date: string | null; status: string; created_at: string;
  guardian_name: string | null; guardian_phone: string | null;
  total: number; late: number; paid: number; overdue: number; balance: number;
};
export type Klass = {
  id: string; name: string; ages: string | null; teacher: string | null; capacity: number; monthly_fee: number;
  online: boolean; active: boolean; sort: number;
};

/** Giriş yapmış kullanıcının okulunu getirir; yoksa uygun sayfaya yönlendirir. */
export async function requireSchool() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase
    .from("school_users")
    .select("school_id, role, class_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!link) redirect("/kurulum");
  const { data: school } = await supabase.from("schools").select("*").eq("id", link.school_id).single();
  if (!school) redirect("/kurulum");
  const role = link.role as Role;
  return {
    supabase, user, school: school as School, role, owner: role === "owner", office: role !== "teacher",
    care: role !== "staff", // sağlık bilgisini görebilir (kurucu/müdür ve öğretmen)
    myClass: link.class_id as string | null, // öğretmen tek sınıfa atanmışsa
  };
}

/** Yalnızca büro (kurucu, müdür, büro) görebilir; öğretmen panele döner. */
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
