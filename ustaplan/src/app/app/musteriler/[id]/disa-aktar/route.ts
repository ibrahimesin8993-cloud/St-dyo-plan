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
  const [as, ds, qs, js, pays] = await Promise.all([
    supabase.from("addresses").select("label,district,address,entry_note,note,active,created_at").eq("customer_id", id).order("created_at"),
    supabase.from("devices").select("name,serial,every_months,last_done,active,created_at").eq("customer_id", id).order("created_at"),
    supabase.from("quotes").select("no,title,status,vat,discount,valid_until,warranty_months,days,note,sent_at,answered_at,answer_name,answer_note,answered_by,created_at,quote_items(kind,name,qty,unit,price,warranty_months)").eq("customer_id", id).order("no"),
    supabase.from("jobs").select("title,starts_at,minutes,days,status,source,vat,discount,warranty_months,note,report,started_at,finished_at,rating,rating_note,claim_at,claim_note,cancelled_by,created_at,addresses(label),job_items(kind,name,qty,unit,price,serial,warranty_months)").eq("customer_id", id).order("starts_at"),
    supabase.from("payments").select("kind,amount,method,date").eq("customer_id", id).order("date"),
  ]);
  if (as.error || ds.error || qs.error || js.error || pays.error) return new NextResponse("Veriler okunamadı, tekrar deneyin", { status: 500 });
  const body = {
    olusturulma: new Date().toISOString(),
    musteri: { ad: c.name, telefon: c.phone, firma: c.company, eposta: c.email, not: c.note, iletisim_izni: c.consent_at, kaynak: c.source, kayit: c.created_at },
    adresler: as.data, cihazlar: ds.data,
    teklifler: qs.data.map(({ quote_items, ...q }) => ({ ...q, kalemler: quote_items })),
    isler: js.data.map(({ addresses, job_items, ...j }) => ({ ...j, adres: (addresses as unknown as { label: string } | null)?.label, kalemler: job_items })),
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
