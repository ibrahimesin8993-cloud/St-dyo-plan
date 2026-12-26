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
    supabase.from("reservations").select("guest_name,check_in,check_out,adults,children,arrival,note,status,source,price,deposit,entered_at,left_at,cancelled_by,created_at,reservation_rooms(rooms(name)),charges(label,amount),guests(name,nationality,doc_kind,doc_no,birth_date,source,kbs_in_at,kbs_out_at,created_at)").eq("customer_id", id).order("check_in"),
    supabase.from("payments").select("kind,amount,method,date").eq("customer_id", id).order("date"),
  ]);
  if (rs.error || pays.error) return new NextResponse("Veriler okunamadı, tekrar deneyin", { status: 500 });
  const body = {
    olusturulma: new Date().toISOString(),
    misafir: { ad: c.name, telefon: c.phone, firma: c.company, eposta: c.email, not: c.note, iletisim_izni: c.consent_at, kaynak: c.source, kayit: c.created_at },
    rezervasyonlar: rs.data.map(({ reservation_rooms, charges, guests, ...r }) => ({ ...r, odalar: (reservation_rooms as unknown as { rooms: { name: string } | null }[]).map((t) => t.rooms?.name), ekstralar: charges, konaklayanlar: guests })),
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
