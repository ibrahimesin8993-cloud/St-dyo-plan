import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** KVKK m.11: müşterinin tüm verilerini tek dosyada indirir */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Giriş gerekli", { status: 401 });
  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
  if (!customer) return new NextResponse("Bulunamadı", { status: 404 });
  // Cilt profili ve uygulama notları yalnızca uzmana açıktır (RLS); resepsiyon hesabında boş gelir.
  const [appointments, packages, payments, skin, notes] = await Promise.all([
    supabase.from("appointments").select("title,starts_at,ends_at,price,status,created_at").eq("customer_id", id).order("starts_at"),
    supabase.from("packages").select("name,total_sessions,price,sold_on").eq("customer_id", id).order("sold_on"),
    supabase.from("payments").select("amount,method,date").eq("customer_id", id).order("date"),
    supabase.from("skin_profiles").select("skin_type,cautions,updated_at").eq("customer_id", id).maybeSingle(),
    supabase.from("treatment_notes").select("area,settings,before_text,after_text,created_at").eq("customer_id", id).order("created_at"),
  ]);
  const body = {
    olusturulma: new Date().toISOString(),
    musteri: { ad: customer.name, telefon: customer.phone, eposta: customer.email, dogum_tarihi: customer.birth_date, acik_riza: customer.consent_at, kayit: customer.created_at },
    randevular: appointments.data ?? [],
    paketler: packages.data ?? [],
    odemeler: payments.data ?? [],
    cilt_profili: skin.data ?? null,
    uygulama_notlari: notes.data ?? [],
  };
  const name = customer.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-");
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="musteri-${name}.json"`,
      "cache-control": "no-store",
    },
  });
}
