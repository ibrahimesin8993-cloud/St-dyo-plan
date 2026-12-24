import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** KVKK m.11: müşterinin tüm verilerini tek dosyada indirir */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Giriş gerekli", { status: 401 });
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) return new NextResponse("Bulunamadı", { status: 404 });
  const [vehicles, appointments, orders, payments] = await Promise.all([
    supabase.from("vehicles").select("id,plate,brand,model,year,fuel,vin,km,tire_hotel,note,created_at").eq("client_id", id).order("created_at"),
    supabase.from("appointments").select("title,plate,starts_at,ends_at,price,status,created_at").eq("client_id", id).order("starts_at"),
    supabase.from("work_orders").select("id,no,vehicle_id,status,km_in,complaint,notes,discount,approved_at,opened_at,delivered_at,next_km,next_date").eq("client_id", id).order("no"),
    supabase.from("payments").select("amount,method,date,note").eq("client_id", id).order("date"),
  ]);
  const ids = (orders.data ?? []).map((o) => o.id);
  const { data: lines } = ids.length
    ? await supabase.from("work_order_lines").select("order_id,kind,name,part_no,qty,unit_price,vat").in("order_id", ids)
    : { data: [] };
  const plate = new Map((vehicles.data ?? []).map((v) => [v.id, v.plate]));
  const body = {
    olusturulma: new Date().toISOString(),
    musteri: {
      ad: client.name, telefon: client.phone, eposta: client.email, sirket: client.company, vkn_tckn: client.tax_no,
      not: client.note, aydinlatma_ve_iletisim_izni: client.consent_at, kayit: client.created_at,
    },
    araclar: (vehicles.data ?? []).map((v) => ({ ...v, id: undefined })),
    randevular: appointments.data ?? [],
    is_emirleri: (orders.data ?? []).map(({ id: oid, vehicle_id, ...o }) => ({
      ...o, plaka: plate.get(vehicle_id) ?? null,
      kalemler: (lines ?? []).filter((l) => l.order_id === oid).map((l) => ({ ...l, order_id: undefined })),
    })),
    odemeler: payments.data ?? [],
  };
  const name = client.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-");
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="musteri-${name}.json"`,
      "cache-control": "no-store",
    },
  });
}
