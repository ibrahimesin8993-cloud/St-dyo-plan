import { NextResponse } from "next/server";
import { requireOffice } from "@/lib/office";

/** KVKK m.11: müşterinin tüm verilerini tek dosyada indirir (yalnızca yönetim) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, admin } = await requireOffice();
  if (!admin) return new NextResponse("Yetki yok", { status: 403 });
  const { data: c } = await supabase.from("customers").select("*, agents(name)").eq("id", id).maybeSingle();
  if (!c) return new NextResponse("Bulunamadı", { status: 404 });
  const res = await Promise.all([
    supabase.from("demands").select("kind,type,areas,rooms,min_price,max_price,min_m2,note,status,source,created_at").eq("customer_id", id).order("created_at"),
    supabase.from("offers").select("status,created_at,answered_at,listings(no,title)").eq("customer_id", id).order("created_at"),
    supabase.from("viewings").select("starts_at,minutes,status,interest,feedback,signed_at,source,listings(no,title)").eq("customer_id", id).order("starts_at"),
    supabase.from("listing_private").select("address,min_price,note,listings(no,title,kind,type,city,district,neighborhood,block_no,parcel_no,price,status,auth_end)").eq("owner_id", id),
    supabase.from("deals").select("id,kind,price,date,fee_buyer,vat_rate,listings(no,title)").eq("customer_id", id).order("date"),
    supabase.from("deals").select("id,kind,price,date,fee_owner,vat_rate,listings(no,title)").eq("owner_id", id).order("date"),
  ]);
  if (res.some((r) => r.error)) return new NextResponse("Veriler okunamadı, tekrar dene", { status: 500 });
  const [demands, offers, viewings, owned, bought, sold] = res.map((r) => (r.data ?? []) as Record<string, unknown>[]);
  const ids = [...bought, ...sold].map((d) => String(d.id));
  const { data: pays, error } = ids.length ? await supabase.from("payments").select("deal_id,side,amount,method,date").in("deal_id", ids) : { data: [], error: null };
  if (error) return new NextResponse("Veriler okunamadı, tekrar dene", { status: 500 });
  const withPays = (rows: Record<string, unknown>[], side: string) =>
    rows.map(({ id: deal, ...r }) => ({ ...r, odemeler: (pays ?? []).filter((p) => p.deal_id === deal && p.side === side).map((p) => ({ tutar: p.amount, yontem: p.method, tarih: p.date })) }));
  const body = {
    olusturulma: new Date().toISOString(),
    musteri: { ad: c.name, telefon: c.phone, eposta: c.email, not: c.note, danisman: c.agents?.name ?? null, iletisim_izni: c.consent_at, kaynak: c.source, kayit: c.created_at },
    talepler: demands,
    gonderilen_portfoyler: offers,
    gosterimler: viewings,
    sahip_oldugu_tasinmazlar: owned,
    alici_veya_kiraci_oldugu_islemler: withPays(bought, "alici"),
    mal_sahibi_oldugu_islemler: withPays(sold, "sahip"),
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="musteri-${id.slice(0, 8)}.json"`,
      "cache-control": "no-store",
    },
  });
}
