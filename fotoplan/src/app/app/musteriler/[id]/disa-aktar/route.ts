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
  const [ss, pays] = await Promise.all([
    supabase.from("shoots").select("title,starts_at,minutes,place,status,source,price,discount,deposit,includes,note,agreed_at,agreed_name,agreed_total,agreed_terms,stage,due_on,gallery_url,delivery_url,select_limit,selected,selected_note,selected_at,delivered_at,share_ok,share_at,rating,rating_note,cancelled_by,created_at,shoot_items(name,qty,price)").eq("customer_id", id).order("starts_at"),
    supabase.from("payments").select("kind,amount,method,date").eq("customer_id", id).order("date"),
  ]);
  if (ss.error || pays.error) return new NextResponse("Veriler okunamadı, tekrar deneyin", { status: 500 });
  const body = {
    olusturulma: new Date().toISOString(),
    musteri: { ad: c.name, esi: c.partner, telefon: c.phone, eposta: c.email, not: c.note, iletisim_izni: c.consent_at, kaynak: c.source, kayit: c.created_at },
    cekimler: ss.data.map(({ shoot_items, ...x }) => ({ ...x, ek_hizmetler: shoot_items })),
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
