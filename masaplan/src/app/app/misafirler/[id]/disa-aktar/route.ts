import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** KVKK m.11: misafirin tüm verilerini tek dosyada indirir */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Giriş gerekli", { status: 401 });
  const { data: c } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
  if (!c) return new NextResponse("Bulunamadı", { status: 404 });
  const [rs, pays] = await Promise.all([
    supabase.from("reservations").select("guest_name,day,starts_at,ends_at,party,area,occasion,note,status,source,confirmed_at,seated_at,cancelled_by,deposit,total,created_at,reservation_tables(tables(name))").eq("customer_id", id).order("starts_at"),
    supabase.from("payments").select("kind,amount,method,date").eq("customer_id", id).order("date"),
  ]);
  if (rs.error || pays.error) return new NextResponse("Veriler okunamadı, tekrar deneyin", { status: 500 });
  const body = {
    olusturulma: new Date().toISOString(),
    misafir: { ad: c.name, telefon: c.phone, firma: c.company, eposta: c.email, not: c.note, iletisim_izni: c.consent_at, kaynak: c.source, kayit: c.created_at },
    rezervasyonlar: rs.data.map(({ reservation_tables, ...r }) => ({ ...r, masalar: (reservation_tables as unknown as { tables: { name: string } | null }[]).map((t) => t.tables?.name) })),
    odemeler: pays.data,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="misafir-${id.slice(0, 8)}.json"`,
      "cache-control": "no-store",
    },
  });
}
