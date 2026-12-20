"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireShop, access, KINDS } from "@/lib/shop";
import { at, isDate, isPlate, isTime, normPlate, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(String(f.get(k) ?? "0").replace(",", ".")) || 0;
const int = (f: FormData, k: string) => (s(f, k) === "" ? null : Math.round(Number(s(f, k).replace(/\D/g, ""))));
const back = (f: FormData, fallback: string) => {
  const b = s(f, "back");
  return b.startsWith("/app") ? b : fallback;
};
function go(path: string, msg: string): never {
  revalidatePath("/app", "layout");
  redirect(path + (path.includes("?") ? "&" : "?") + "m=" + encodeURIComponent(msg));
}

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü */
async function ctx() {
  const c = await requireShop();
  if (!access(c.shop).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}
type Ctx = Awaited<ReturnType<typeof ctx>>;

const vehicleFields = (f: FormData) => {
  const year = int(f, "year");
  const fuel = s(f, "fuel");
  const vin = s(f, "vin").toUpperCase().replace(/\s/g, "");
  return {
    brand: s(f, "brand") || null,
    model: s(f, "model") || null,
    year: year && year >= 1950 && year <= 2100 ? year : null,
    fuel: ["benzin", "dizel", "lpg", "hibrit", "elektrik"].includes(fuel) ? fuel : null,
    vin: /^[A-HJ-NPR-Z0-9]{17}$/.test(vin) ? vin : null,
  };
};

/**
 * Formdaki müşteri + plaka bilgisinden müşteri ve araç kaydını bulur ya da oluşturur.
 * Plaka kayıtlıysa araç ve sahibi oradan gelir; değilse seçilen ya da yeni müşteriye araç kartı açılır.
 */
async function resolveVehicle({ supabase, shop }: Ctx, f: FormData, fallback: string, plateRequired: boolean) {
  const plate = normPlate(s(f, "plate"));
  if (plate && !isPlate(plate)) go(fallback, "Plakayı kontrol et (ör. 34 ABC 123)");
  if (!plate && plateRequired) go(fallback, "Plaka gerekli");
  let clientId = s(f, "client_id");
  let vehicleId: string | null = null;
  if (plate) {
    const { data: v } = await supabase.from("vehicles").select("id,client_id").eq("plate", plate).maybeSingle();
    if (v) return { clientId: v.client_id as string, vehicleId: v.id as string, plate };
  }
  if (!clientId) {
    const name = s(f, "new_name");
    if (name.length < 2) go(fallback, "Müşteri seç ya da yeni müşteri adı yaz");
    if (f.get("consent") !== "on") go(fallback, "Yeni müşteri için aydınlatma kutusunu işaretle");
    const { data: c } = await supabase.from("clients").insert({
      shop_id: shop.id, name, phone: s(f, "new_phone") || null, consent_at: new Date().toISOString(),
    }).select("id").single();
    if (!c) go(fallback, "Müşteri eklenemedi");
    clientId = c.id;
  }
  if (plate) {
    const { data: v, error } = await supabase.from("vehicles").insert({
      shop_id: shop.id, client_id: clientId, plate, ...vehicleFields(f), km: int(f, "km_in") ?? int(f, "km"),
    }).select("id").single();
    if (error || !v) go(fallback, "Araç kartı açılamadı");
    vehicleId = v.id;
  }
  return { clientId, vehicleId, plate: plate || null };
}

// ---------- Müşteriler ----------
export async function addClient(f: FormData) {
  const { supabase, shop } = await ctx();
  const name = s(f, "name");
  if (name.length < 2) go(back(f, "/app/musteriler"), "Ad soyad / unvan gerekli");
  if (f.get("consent") !== "on") go(back(f, "/app/musteriler"), "Müşteriyi KVKK kapsamında aydınlattığını işaretle");
  const tax = s(f, "tax_no").replace(/\D/g, "");
  const { data, error } = await supabase.from("clients").insert({
    shop_id: shop.id, name, phone: s(f, "phone") || null, email: s(f, "email") || null,
    company: f.get("company") === "on", tax_no: /^\d{10,11}$/.test(tax) ? tax : null,
    note: s(f, "note") || null, consent_at: new Date().toISOString(),
  }).select("id").single();
  if (error || !data) go(back(f, "/app/musteriler"), "Müşteri eklenemedi");
  go(`/app/musteriler/${data.id}`, "Müşteri eklendi");
}

export async function updateClient(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const tax = s(f, "tax_no").replace(/\D/g, "");
  const { error } = await supabase.from("clients").update({
    name: s(f, "name"), phone: s(f, "phone") || null, email: s(f, "email") || null,
    company: f.get("company") === "on", tax_no: /^\d{10,11}$/.test(tax) ? tax : null, note: s(f, "note") || null,
  }).eq("id", id);
  go(`/app/musteriler/${id}`, error ? "Kaydedilemedi" : "Kaydedildi");
}

export async function deleteClient(f: FormData) {
  const { supabase } = await ctx();
  if (s(f, "confirm") !== "SİL") go(`/app/musteriler/${s(f, "id")}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { error } = await supabase.from("clients").delete().eq("id", s(f, "id"));
  go("/app/musteriler", error ? "Silinemedi" : "Müşteri, araçları ve tüm kayıtları kalıcı olarak silindi");
}

// ---------- Araçlar ----------
export async function addVehicle(f: FormData) {
  const c = await ctx();
  const fallback = back(f, "/app/araclar");
  const plate = normPlate(s(f, "plate"));
  if (!isPlate(plate)) go(fallback, "Plakayı kontrol et (ör. 34 ABC 123)");
  const { data: ex } = await c.supabase.from("vehicles").select("id").eq("plate", plate).maybeSingle();
  if (ex) go(`/app/araclar/${ex.id}`, "Bu plaka zaten kayıtlı");
  const r = await resolveVehicle(c, f, fallback, true);
  if (s(f, "tire_hotel") || s(f, "note")) {
    await c.supabase.from("vehicles").update({ tire_hotel: s(f, "tire_hotel") || null, note: s(f, "note") || null }).eq("id", r.vehicleId!);
  }
  go(`/app/araclar/${r.vehicleId}`, "Araç kartı açıldı");
}

export async function updateVehicle(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const plate = normPlate(s(f, "plate"));
  if (!isPlate(plate)) go(`/app/araclar/${id}`, "Plakayı kontrol et");
  const { error } = await supabase.from("vehicles").update({
    plate, ...vehicleFields(f), km: int(f, "km"), tire_hotel: s(f, "tire_hotel") || null, note: s(f, "note") || null,
  }).eq("id", id);
  go(`/app/araclar/${id}`, error ? (error.code === "23505" ? "Bu plaka başka bir araçta kayıtlı" : "Kaydedilemedi, şasi no / yıl alanlarını kontrol et") : "Kaydedildi");
}

export async function deleteVehicle(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  if (s(f, "confirm") !== "SİL") go(`/app/araclar/${id}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data: v } = await supabase.from("vehicles").select("client_id").eq("id", id).maybeSingle();
  const { error } = await supabase.from("vehicles").delete().eq("id", id);
  go(v ? `/app/musteriler/${v.client_id}` : "/app/araclar", error ? "Silinemedi" : "Araç ve iş emirleri silindi");
}

// ---------- Randevular ----------
/** Randevuyu istenen ya da ilk boş lifte yerleştirir */
async function placeAppointment({ supabase, shop }: Ctx, row: Record<string, unknown>, bay: number, id?: string) {
  const order = bay >= 1 && bay <= shop.bays ? [bay] : Array.from({ length: shop.bays }, (_, i) => i + 1);
  let last: { code?: string } | null = null;
  for (const b of order) {
    const q = id
      ? supabase.from("appointments").update({ ...row, bay: b }).eq("id", id)
      : supabase.from("appointments").insert({ ...row, bay: b });
    const { error } = await q;
    if (!error) return null;
    last = error;
    if (error.code !== "23P01") break;
  }
  return last;
}

export async function addAppointment(f: FormData) {
  const c = await ctx();
  const { supabase, shop } = c;
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  const { clientId, vehicleId, plate } = await resolveVehicle(c, f, fallback, false);
  const { data: svc } = s(f, "service_id")
    ? await supabase.from("services").select("*").eq("id", s(f, "service_id")).maybeSingle()
    : { data: null };
  const mins = n(f, "minutes") || svc?.minutes || 60;
  const start = new Date(at(date, time));
  const end = new Date(start.getTime() + mins * 60000);
  const error = await placeAppointment(c, {
    shop_id: shop.id, client_id: clientId, vehicle_id: vehicleId, plate, service_id: svc?.id ?? null,
    title: svc?.name || s(f, "title") || "Servis",
    starts_at: start.toISOString(), ends_at: end.toISOString(),
    price: s(f, "price") !== "" ? n(f, "price") : svc?.price ?? 0, status: "planli",
  }, n(f, "bay"));
  if (error) go(fallback, error.code === "23P01" ? "Bu saatte boş lift / alan yok" : "Randevu eklenemedi");
  go(fallback, "Randevu eklendi");
}

const STATUS_MSG: Record<string, string> = {
  planli: "Randevu onaylandı", geldi: "Araç geldi olarak işaretlendi", gelmedi: "Gelmedi olarak işaretlendi", iptal: "Randevu iptal edildi",
};
export async function setStatus(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "status");
  if (!STATUS_MSG[st]) go(back(f, "/app"), "Geçersiz durum");
  const { error } = await supabase.from("appointments").update({ status: st }).eq("id", s(f, "id"));
  go(back(f, "/app"), error ? (error.code === "23P01" ? "Bu saatte o lift dolu, randevuyu başka saate/lifte taşı" : "Güncellenemedi") : STATUS_MSG[st]);
}

export async function moveAppointment(f: FormData) {
  const c = await ctx();
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  const { data: a } = await c.supabase.from("appointments").select("starts_at,ends_at").eq("id", s(f, "id")).single();
  if (!a) go(fallback, "Randevu bulunamadı");
  const len = new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime();
  const start = new Date(at(date, time));
  const error = await placeAppointment(c, {
    starts_at: start.toISOString(), ends_at: new Date(start.getTime() + len).toISOString(), price: n(f, "price"),
  }, n(f, "bay"), s(f, "id"));
  go(fallback, error ? (error.code === "23P01" ? "Bu saatte boş lift / alan yok" : "Güncellenemedi") : "Randevu güncellendi");
}

export async function deleteAppointment(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("appointments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/takvim"), "Randevu silindi");
}

/** Randevudaki aracı bir müşteri aracına bağlar (online talepte plaka başka karttaysa) */
export async function linkVehicle(f: FormData) {
  const c = await ctx();
  const id = s(f, "id");
  const here = `/app/randevu/${id}`;
  const { data: a } = await c.supabase.from("appointments").select("client_id").eq("id", id).single();
  if (!a) go(here, "Randevu bulunamadı");
  f.set("client_id", a.client_id);
  const r = await resolveVehicle(c, f, here, true);
  await c.supabase.from("appointments").update({ vehicle_id: r.vehicleId, client_id: r.clientId, plate: r.plate }).eq("id", id);
  go(here, "Araç bağlandı");
}

// ---------- İş emirleri ----------
export async function openWorkOrder(f: FormData) {
  const c = await ctx();
  const { supabase, shop } = c;
  const fallback = back(f, "/app/is-emirleri");
  const apptId = s(f, "appointment_id") || null;
  let clientId: string, vehicleId: string | null;
  if (s(f, "vehicle_id")) {
    const { data: v } = await supabase.from("vehicles").select("id,client_id").eq("id", s(f, "vehicle_id")).single();
    if (!v) go(fallback, "Araç bulunamadı");
    clientId = v.client_id; vehicleId = v.id;
  } else {
    ({ clientId, vehicleId } = await resolveVehicle(c, f, fallback, true));
  }
  if (apptId) {
    const { data: ex } = await supabase.from("work_orders").select("id").eq("appointment_id", apptId).maybeSingle();
    if (ex) go(`/app/is-emirleri/${ex.id}`, "Bu randevunun iş emri zaten açık");
  }
  const { data: o, error } = await supabase.from("work_orders").insert({
    shop_id: shop.id, client_id: clientId, vehicle_id: vehicleId, appointment_id: apptId,
    km_in: int(f, "km_in"), complaint: s(f, "complaint") || null,
  }).select("id").single();
  if (error || !o) go(fallback, "İş emri açılamadı");
  // Randevudaki hizmet varsa işçilik kalemi olarak ekle (fiyat KDV dahil girildiği için KDV'siz tutara çevrilir)
  if (apptId) {
    const { data: a } = await supabase.from("appointments").select("title,price,status").eq("id", apptId).single();
    if (a) {
      if (Number(a.price) > 0) {
        await supabase.from("work_order_lines").insert({
          shop_id: shop.id, order_id: o.id, kind: "iscilik", name: a.title, qty: 1,
          unit_price: Math.round((Number(a.price) / 1.2) * 100) / 100, vat: 20,
        });
      }
      if (a.status === "planli") await supabase.from("appointments").update({ status: "geldi" }).eq("id", apptId);
    }
  }
  go(`/app/is-emirleri/${o.id}`, "İş emri açıldı");
}

export async function updateWorkOrder(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const { error } = await supabase.from("work_orders").update({
    km_in: int(f, "km_in"), complaint: s(f, "complaint") || null, notes: s(f, "notes") || null, discount: n(f, "discount"),
  }).eq("id", id);
  go(`/app/is-emirleri/${id}`, error ? "Kaydedilemedi" : "İş emri kaydedildi");
}

const WO_MSG: Record<string, string> = {
  acik: "Kabul durumuna alındı", islemde: "İşleme alındı", parca: "Parça bekleniyor olarak işaretlendi",
  hazir: "Araç hazır. Müşteriye haber vermeyi unutma", teslim: "Araç teslim edildi", iptal: "İş emri iptal edildi",
};
export async function setOrderStatus(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), st = s(f, "status");
  if (!WO_MSG[st]) go(back(f, `/app/is-emirleri/${id}`), "Geçersiz durum");
  const row: Record<string, unknown> = { status: st };
  if (st === "teslim") {
    row.next_km = int(f, "next_km");
    row.next_date = isDate(s(f, "next_date")) ? s(f, "next_date") : null;
    if (s(f, "km_in")) row.km_in = int(f, "km_in");
  }
  const { error } = await supabase.from("work_orders").update(row).eq("id", id);
  go(back(f, `/app/is-emirleri/${id}`), error ? "Güncellenemedi" : WO_MSG[st]);
}

export async function deleteWorkOrder(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("work_orders").delete().eq("id", s(f, "id"));
  go("/app/is-emirleri", "İş emri silindi");
}

export async function addLine(f: FormData) {
  const { supabase, shop } = await ctx();
  const id = s(f, "order_id");
  const here = `/app/is-emirleri/${id}`;
  const name = s(f, "name");
  if (!name) go(here, "Kalem adı gerekli");
  const vat = [0, 1, 10, 20].includes(n(f, "vat")) ? n(f, "vat") : 20;
  let unit = n(f, "unit_price");
  if (f.get("incl") === "on") unit = Math.round((unit / (1 + vat / 100)) * 100) / 100; // KDV dahil girildiyse
  const { error } = await supabase.from("work_order_lines").insert({
    shop_id: shop.id, order_id: id, kind: s(f, "kind") === "iscilik" ? "iscilik" : "parca",
    name, part_no: s(f, "part_no") || null, qty: n(f, "qty") || 1, unit_price: unit, vat,
  });
  // Kalem değişince eski onay geçersiz olur
  if (!error) await supabase.from("work_orders").update({ approved_at: null }).eq("id", id);
  go(here, error ? "Kalem eklenemedi, miktar ve fiyatı kontrol et" : "Kalem eklendi");
}

export async function deleteLine(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "order_id");
  await supabase.from("work_order_lines").delete().eq("id", s(f, "id"));
  await supabase.from("work_orders").update({ approved_at: null }).eq("id", id);
  go(`/app/is-emirleri/${id}`, "Kalem silindi");
}

export async function markReminded(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("work_orders").update({ reminded_at: f.get("undo") ? null : new Date().toISOString() }).eq("id", s(f, "id"));
  go(back(f, "/app"), f.get("undo") ? "Hatırlatma geri alındı" : "Hatırlatma gönderildi olarak işaretlendi");
}

// ---------- Hizmetler ----------
export async function addService(f: FormData) {
  const { supabase, shop } = await ctx();
  const { error } = await supabase.from("services").insert({
    shop_id: shop.id, name: s(f, "name"), minutes: n(f, "minutes"), price: n(f, "price"), online: f.get("online") === "on",
    interval_km: int(f, "interval_km") || null, interval_months: int(f, "interval_months") || null,
  });
  go("/app/hizmetler", error ? "Hizmet eklenemedi, alanları kontrol et" : "Hizmet eklendi");
}

export async function toggleService(f: FormData) {
  const { supabase } = await ctx();
  const field = s(f, "field") === "online" ? "online" : "active";
  await supabase.from("services").update({ [field]: s(f, "value") === "1" }).eq("id", s(f, "id"));
  go("/app/hizmetler", "Hizmet güncellendi");
}

// ---------- Ödemeler ----------
export async function addPayment(f: FormData) {
  const { supabase, shop } = await ctx();
  const amount = n(f, "amount");
  if (!(amount > 0)) go(back(f, "/app/odemeler"), "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    shop_id: shop.id, client_id: s(f, "client_id"), order_id: s(f, "order_id") || null, amount,
    method: ["Kart", "Nakit", "Havale"].includes(s(f, "method")) ? s(f, "method") : "Kart",
    date: isDate(s(f, "date")) ? s(f, "date") : today(), note: s(f, "note") || null,
  });
  go(back(f, "/app/odemeler"), error ? "Ödeme kaydedilemedi" : "Ödeme kaydedildi");
}

export async function deletePayment(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("payments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/odemeler"), "Ödeme silindi");
}

// ---------- Ayarlar ----------
export async function updateSettings(f: FormData) {
  const { supabase, shop, role } = await requireShop();
  if (role !== "owner") go("/app/ayarlar", "Ayarları yalnızca hesap sahibi değiştirebilir");
  const days = f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
  const start = s(f, "work_start"), end = s(f, "work_end");
  const kind = s(f, "kind");
  if (!isTime(start) || !isTime(end) || end <= start) go("/app/ayarlar", "Çalışma saatlerini kontrol et");
  const { error } = await supabase.rpc("update_shop", {
    p_id: shop.id, p_name: s(f, "name") || shop.name, p_kind: kind in KINDS ? kind : shop.kind, p_phone: s(f, "phone"),
    p_bays: Math.min(20, Math.max(1, n(f, "bays") || shop.bays)),
    p_days: days, p_start: start, p_end: end, p_booking: f.get("booking") === "on",
  });
  go("/app/ayarlar", error ? "Kaydedilemedi" : "Ayarlar kaydedildi");
}
