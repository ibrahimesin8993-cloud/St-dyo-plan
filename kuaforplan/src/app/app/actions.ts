"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSalon, access, KINDS } from "@/lib/salon";
import { at, isDate, isTime, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(String(f.get(k) ?? 0).replace(",", "."));
const back = (f: FormData, fallback: string) => {
  const b = s(f, "back");
  return b.startsWith("/app") ? b : fallback;
};
function go(path: string, msg: string): never {
  revalidatePath("/app", "layout");
  redirect(path + (path.includes("?") ? "&" : "?") + "m=" + encodeURIComponent(msg));
}
const days = (f: FormData) => [...new Set(f.getAll("days").map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü */
async function ctx() {
  const c = await requireSalon();
  if (!access(c.salon).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}
/** Personel, hizmet ve ayar işlemleri yalnızca salon sahibine açık */
async function ownerCtx(fallback: string) {
  const c = await ctx();
  if (!c.owner) go(fallback, "Bu işlemi yalnızca salon sahibi yapabilir");
  return c;
}

// ---------- Müşteriler ----------
export async function addCustomer(f: FormData) {
  const { supabase, salon } = await ctx();
  const name = s(f, "name");
  if (name.length < 2) go(back(f, "/app/musteriler"), "Ad soyad gerekli");
  if (f.get("consent") !== "on") go(back(f, "/app/musteriler"), "Müşteriyi KVKK konusunda bilgilendirdiğini işaretle");
  const { data, error } = await supabase.from("customers").insert({
    salon_id: salon.id, name, phone: s(f, "phone") || null,
    birth_date: isDate(s(f, "birth_date")) ? s(f, "birth_date") : null, note: s(f, "note") || null,
    consent_at: new Date().toISOString(),
  }).select("id").single();
  if (error || !data) go(back(f, "/app/musteriler"), "Müşteri eklenemedi");
  go(`/app/musteriler/${data.id}`, "Müşteri eklendi");
}

export async function updateCustomer(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const { error } = await supabase.from("customers").update({
    name: s(f, "name"), phone: s(f, "phone") || null,
    birth_date: isDate(s(f, "birth_date")) ? s(f, "birth_date") : null, note: s(f, "note") || null,
  }).eq("id", id);
  go(`/app/musteriler/${id}`, error ? "Kaydedilemedi" : "Kaydedildi");
}

export async function deleteCustomer(f: FormData) {
  const { supabase } = await ctx();
  if (s(f, "confirm") !== "SİL") go(`/app/musteriler/${s(f, "id")}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { error } = await supabase.from("customers").delete().eq("id", s(f, "id"));
  go("/app/musteriler", error ? "Silinemedi" : "Müşteri ve tüm kayıtları kalıcı olarak silindi");
}

// ---------- Randevular ----------
export async function addAppointment(f: FormData) {
  const { supabase, salon } = await ctx();
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  const staffId = s(f, "staff_id");
  if (!staffId) go(fallback, "Personel seç");
  let customerId = s(f, "customer_id");
  const newName = s(f, "new_name");
  if (!customerId && newName) {
    if (f.get("consent") !== "on") go(fallback, "Yeni müşteri için KVKK bilgilendirme kutusunu işaretle");
    const { data: c } = await supabase.from("customers").insert({
      salon_id: salon.id, name: newName, phone: s(f, "new_phone") || null, consent_at: new Date().toISOString(),
    }).select("id").single();
    customerId = c?.id ?? "";
  }
  if (!customerId) go(fallback, "Müşteri seç ya da yeni müşteri adı yaz");
  const { data: svc } = s(f, "service_id")
    ? await supabase.from("services").select("*").eq("id", s(f, "service_id")).maybeSingle()
    : { data: null };
  const mins = n(f, "minutes") || svc?.minutes || 30;
  const reward = f.get("reward") === "on";
  const start = new Date(at(date, time));
  const end = new Date(start.getTime() + mins * 60000);
  const { error } = await supabase.from("appointments").insert({
    salon_id: salon.id, customer_id: customerId, staff_id: staffId, service_id: svc?.id ?? null,
    title: svc?.name || s(f, "title") || "Hizmet",
    starts_at: start.toISOString(), ends_at: end.toISOString(),
    price: reward ? 0 : s(f, "price") !== "" ? n(f, "price") : svc?.price ?? 0, reward, status: "planli",
  });
  if (error) go(fallback, error.code === "23P01" ? "Bu personelin o saatte başka randevusu var" : "Randevu eklenemedi");
  go(fallback, "Randevu eklendi");
}

const STATUS_MSG: Record<string, string> = {
  planli: "Randevu onaylandı", geldi: "Geldi olarak işaretlendi", gelmedi: "Gelmedi olarak işaretlendi", iptal: "Randevu iptal edildi",
};
export async function setStatus(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "status");
  if (!STATUS_MSG[st]) go(back(f, "/app"), "Geçersiz durum");
  const { error } = await supabase.from("appointments").update({ status: st }).eq("id", s(f, "id"));
  go(back(f, "/app"), error ? (error.code === "23P01" ? "Bu personelin o saatte başka randevusu var" : "Güncellenemedi") : STATUS_MSG[st]);
}

export async function moveAppointment(f: FormData) {
  const { supabase } = await ctx();
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  const { data: a } = await supabase.from("appointments").select("starts_at,ends_at").eq("id", s(f, "id")).single();
  if (!a) go(fallback, "Randevu bulunamadı");
  const len = new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime();
  const start = new Date(at(date, time));
  const reward = f.get("reward") === "on";
  const { error } = await supabase.from("appointments").update({
    starts_at: start.toISOString(), ends_at: new Date(start.getTime() + len).toISOString(),
    staff_id: s(f, "staff_id"), price: reward ? 0 : n(f, "price"), reward,
  }).eq("id", s(f, "id"));
  go(fallback, error ? (error.code === "23P01" ? "Bu personelin o saatte başka randevusu var" : "Güncellenemedi") : "Randevu güncellendi");
}

export async function deleteAppointment(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("appointments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/takvim"), "Randevu silindi");
}

// ---------- Personel ----------
export async function addStaff(f: FormData) {
  const { supabase, salon } = await ownerCtx("/app/personel");
  const name = s(f, "name");
  if (name.length < 2) go("/app/personel", "Personel adı gerekli");
  const { error } = await supabase.from("staff").insert({
    salon_id: salon.id, name, phone: s(f, "phone") || null, commission: n(f, "commission"),
    work_days: days(f).length ? days(f) : salon.work_days,
  });
  go("/app/personel", error ? "Personel eklenemedi, prim oranı 0–100 olmalı" : "Personel eklendi");
}

export async function updateStaff(f: FormData) {
  const { supabase } = await ownerCtx("/app/personel");
  const { error } = await supabase.from("staff").update({
    name: s(f, "name"), phone: s(f, "phone") || null, commission: n(f, "commission"), work_days: days(f),
    online: f.get("online") === "on", active: f.get("active") === "on",
  }).eq("id", s(f, "id"));
  go("/app/personel", error ? "Kaydedilemedi, prim oranı 0–100 olmalı" : "Personel güncellendi");
}

// ---------- Hizmetler ----------
export async function addService(f: FormData) {
  const { supabase, salon } = await ownerCtx("/app/hizmetler");
  const { error } = await supabase.from("services").insert({
    salon_id: salon.id, name: s(f, "name"), minutes: n(f, "minutes"), price: n(f, "price"), online: f.get("online") === "on",
  });
  go("/app/hizmetler", error ? "Hizmet eklenemedi, alanları kontrol et" : "Hizmet eklendi");
}

export async function toggleService(f: FormData) {
  const { supabase } = await ownerCtx("/app/hizmetler");
  const field = s(f, "field") === "online" ? "online" : "active";
  await supabase.from("services").update({ [field]: s(f, "value") === "1" }).eq("id", s(f, "id"));
  go("/app/hizmetler", "Hizmet güncellendi");
}

// ---------- Ödemeler ----------
export async function addPayment(f: FormData) {
  const { supabase, salon } = await ctx();
  const amount = n(f, "amount");
  if (!(amount > 0)) go(back(f, "/app/odemeler"), "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    salon_id: salon.id, customer_id: s(f, "customer_id"), amount, method: s(f, "method") || "Kart",
    date: isDate(s(f, "date")) ? s(f, "date") : today(),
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
  const { supabase, salon, owner } = await requireSalon();
  if (!owner) go("/app/ayarlar", "Ayarları yalnızca salon sahibi değiştirebilir");
  const start = s(f, "work_start"), end = s(f, "work_end");
  const kind = s(f, "kind");
  const every = Math.round(n(f, "loyalty_every"));
  if (!isTime(start) || !isTime(end) || end <= start) go("/app/ayarlar", "Çalışma saatlerini kontrol et");
  if (!(every >= 0 && every <= 50)) go("/app/ayarlar", "Sadakat ziyaret sayısı 0–50 arası olmalı");
  const { error } = await supabase.rpc("update_salon", {
    p_id: salon.id, p_name: s(f, "name") || salon.name, p_kind: kind in KINDS ? kind : salon.kind,
    p_days: days(f), p_start: start, p_end: end, p_booking: f.get("booking") === "on",
    p_loyalty: every, p_reward: s(f, "loyalty_reward"),
  });
  go("/app/ayarlar", error ? "Kaydedilemedi" : "Ayarlar kaydedildi");
}
