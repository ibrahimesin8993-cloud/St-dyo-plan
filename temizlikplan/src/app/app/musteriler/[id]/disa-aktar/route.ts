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
  const [as, ps, js, pays] = await Promise.all([
    supabase.from("addresses").select("label,district,address,size_note,entry_note,note,active,created_at").eq("customer_id", id).order("created_at"),
    supabase.from("plans").select("title,weekdays,every_weeks,time,minutes,price,starts_on,ends_on,active,note").eq("customer_id", id).order("created_at"),
    supabase.from("jobs").select("title,qty,starts_at,minutes,status,source,price,extra,extra_note,note,started_at,finished_at,rating,rating_note,cancelled_by,created_at,addresses(label)").eq("customer_id", id).order("starts_at"),
    supabase.from("payments").select("kind,amount,method,date").eq("customer_id", id).order("date"),
  ]);
  if (as.error || ps.error || js.error || pays.error) return new NextResponse("Veriler okunamadı, tekrar deneyin", { status: 500 });
  const body = {
    olusturulma: new Date().toISOString(),
    musteri: { ad: c.name, telefon: c.phone, firma: c.company, eposta: c.email, not: c.note, iletisim_izni: c.consent_at, kaynak: c.source, kayit: c.created_at },
    adresler: as.data, periyodik_isler: ps.data,
    isler: js.data.map(({ addresses, ...j }) => ({ ...j, adres: (addresses as unknown as { label: string } | null)?.label })),
    odemeler: pays.data,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="musteri-${id.slice(0, 8)}.json"`,
      "cache-control": "no-store",
    },
  });
}
