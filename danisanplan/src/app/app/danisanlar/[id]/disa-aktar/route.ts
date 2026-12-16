import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** KVKK m.11: danışanın tüm verilerini tek dosyada indirir */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Giriş gerekli", { status: 401 });
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) return new NextResponse("Bulunamadı", { status: 404 });
  const [appointments, payments, notes, measurements] = await Promise.all([
    supabase.from("appointments").select("title,starts_at,ends_at,price,status,created_at").eq("client_id", id).order("starts_at"),
    supabase.from("payments").select("amount,method,date").eq("client_id", id).order("date"),
    supabase.from("session_notes").select("body,created_at").eq("client_id", id).order("created_at"),
    supabase.from("measurements").select("date,weight,waist,fat,note").eq("client_id", id).order("date"),
  ]);
  const body = {
    olusturulma: new Date().toISOString(),
    danisan: { ad: client.name, telefon: client.phone, eposta: client.email, dogum_tarihi: client.birth_date, acik_riza: client.consent_at, kayit: client.created_at },
    randevular: appointments.data ?? [],
    odemeler: payments.data ?? [],
    seans_notlari: notes.data ?? [],
    olcumler: measurements.data ?? [],
  };
  const name = client.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-");
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="danisan-${name}.json"`,
      "cache-control": "no-store",
    },
  });
}
