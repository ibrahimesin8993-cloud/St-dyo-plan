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
  const [bookings, payments, subscriptions, fields] = await Promise.all([
    supabase.from("bookings").select("field_id,starts_at,ends_at,price,deposit,status,note,created_at").eq("customer_id", id).order("starts_at"),
    supabase.from("payments").select("kind,amount,method,date").eq("customer_id", id).order("date"),
    supabase.from("subscriptions").select("field_id,weekday,start_time,minutes,price,starts_on,until,active").eq("customer_id", id),
    supabase.from("fields").select("id,name"),
  ]);
  const fn = new Map((fields.data ?? []).map((f) => [f.id, f.name]));
  const body = {
    olusturulma: new Date().toISOString(),
    musteri: { ad: c.name, telefon: c.phone, takim: c.team, eposta: c.email, not: c.note, iletisim_izni: c.consent_at, kaynak: c.source, kayit: c.created_at },
    rezervasyonlar: (bookings.data ?? []).map(({ field_id, ...b }) => ({ saha: fn.get(field_id), ...b })),
    abonmanlar: (subscriptions.data ?? []).map(({ field_id, ...s }) => ({ saha: fn.get(field_id), ...s })),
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
