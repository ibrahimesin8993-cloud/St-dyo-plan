import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** KVKK m.11: hayvan sahibinin ve hayvanlarının tüm verilerini tek dosyada indirir */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Giriş gerekli", { status: 401 });
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) return new NextResponse("Bulunamadı", { status: 404 });
  const [pets, appointments, payments, vaccinations, exams] = await Promise.all([
    supabase.from("pets").select("id,name,species,breed,sex,neutered,birth_date,color,microchip,note,deceased,created_at").eq("client_id", id).order("created_at"),
    supabase.from("appointments").select("pet_id,title,starts_at,ends_at,price,status,created_at").eq("client_id", id).order("starts_at"),
    supabase.from("payments").select("amount,method,date,note").eq("client_id", id).order("date"),
    supabase.from("vaccinations").select("pet_id,vaccine,given_on,next_due,lot").eq("client_id", id).order("given_on"),
    // Yalnızca hekim rolü görebilir (RLS); asistan indirirse bu bölüm boş gelir
    supabase.from("exam_notes").select("pet_id,date,weight,temperature,complaint,findings,diagnosis,treatment").eq("client_id", id).order("date"),
  ]);
  const body = {
    olusturulma: new Date().toISOString(),
    sahip: { ad: client.name, telefon: client.phone, eposta: client.email, adres: client.address, iletisim_izni: client.consent_at, kayit: client.created_at },
    hayvanlar: (pets.data ?? []).map((p) => ({
      ...p,
      asilar: (vaccinations.data ?? []).filter((v) => v.pet_id === p.id),
      muayeneler: (exams.data ?? []).filter((e) => e.pet_id === p.id),
    })),
    randevular: appointments.data ?? [],
    odemeler: payments.data ?? [],
  };
  const name = client.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-");
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="sahip-${name}.json"`,
      "cache-control": "no-store",
    },
  });
}
