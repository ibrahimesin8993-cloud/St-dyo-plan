import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** KVKK m.11: müşterinin tüm verilerini tek dosyada indirir */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Giriş gerekli", { status: 401 });
  const { data: c } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
  if (!c) return new NextResponse("Bulunamadı", { status: 404 });
  const [appointments, payments, staff] = await Promise.all([
    supabase.from("appointments").select("title,staff_id,starts_at,ends_at,price,reward,status,created_at").eq("customer_id", id).order("starts_at"),
    supabase.from("payments").select("amount,method,date").eq("customer_id", id).order("date"),
    supabase.from("staff").select("id,name"),
  ]);
  const st = new Map((staff.data ?? []).map((p) => [p.id, p.name]));
  const body = {
    olusturulma: new Date().toISOString(),
    musteri: { ad: c.name, telefon: c.phone, dogum_gunu: c.birth_date, not: c.note, kvkk_bilgilendirme: c.consent_at, kayit: c.created_at, kaynak: c.source },
    randevular: (appointments.data ?? []).map(({ staff_id, ...a }) => ({ ...a, personel: st.get(staff_id) ?? null })),
    odemeler: payments.data ?? [],
  };
  const name = c.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-");
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="musteri-${name}.json"`,
      "cache-control": "no-store",
    },
  });
}
