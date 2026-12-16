"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireClinic, access, PROFESSIONS } from "@/lib/clinic";
import { at, isDate, isTime, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(f.get(k) ?? 0);
const num = (f: FormData, k: string) => (s(f, k) === "" ? null : Number(s(f, k).replace(",", ".")));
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
  const c = await requireClinic();
  if (!access(c.clinic).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}

// ---------- Danışanlar ----------
export async function addClient(f: FormData) {
  const { supabase, clinic } = await ctx();
  const name = s(f, "name");
  if (name.length < 2) go(back(f, "/app/danisanlar"), "Ad soyad gerekli");
  if (f.get("consent") !== "on") go(back(f, "/app/danisanlar"), "Sağlık verisi işleyebilmek için danışanın açık rızası gerekli");
  const { data, error } = await supabase.from("clients").insert({
    clinic_id: clinic.id, name, phone: s(f, "phone") || null, email: s(f, "email") || null,
    birth_date: isDate(s(f, "birth_date")) ? s(f, "birth_date") : null, note: s(f, "note") || null,
    consent_at: new Date().toISOString(),
  }).select("id").single();
  if (error || !data) go(back(f, "/app/danisanlar"), "Danışan eklenemedi");
  go(`/app/danisanlar/${data.id}`, "Danışan eklendi");
}

export async function updateClient(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const { error } = await supabase.from("clients").update({
    name: s(f, "name"), phone: s(f, "phone") || null, email: s(f, "email") || null,
    birth_date: isDate(s(f, "birth_date")) ? s(f, "birth_date") : null, note: s(f, "note") || null,
  }).eq("id", id);
  go(`/app/danisanlar/${id}`, error ? "Kaydedilemedi" : "Kaydedildi");
}

export async function deleteClient(f: FormData) {
  const { supabase } = await ctx();
  if (s(f, "confirm") !== "SİL") go(`/app/danisanlar/${s(f, "id")}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { error } = await supabase.from("clients").delete().eq("id", s(f, "id"));
  go("/app/danisanlar", error ? "Silinemedi" : "Danışan ve tüm kayıtları kalıcı olarak silindi");
}

// ---------- Randevular ----------
export async function addAppointment(f: FormData) {
  const { supabase, clinic } = await ctx();
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  let clientId = s(f, "client_id");
  const newName = s(f, "new_name");
  if (!clientId && newName) {
    if (f.get("consent") !== "on") go(fallback, "Yeni danışan için açık rıza kutusunu işaretle");
    const { data: c } = await supabase.from("clients").insert({
      clinic_id: clinic.id, name: newName, phone: s(f, "new_phone") || null, consent_at: new Date().toISOString(),
    }).select("id").single();
    clientId = c?.id ?? "";
  }
  if (!clientId) go(fallback, "Danışan seç ya da yeni danışan adı yaz");
  const { data: svc } = s(f, "service_id")
    ? await supabase.from("services").select("*").eq("id", s(f, "service_id")).maybeSingle()
    : { data: null };
  const mins = n(f, "minutes") || svc?.minutes || 50;
  const start = new Date(at(date, time));
  const end = new Date(start.getTime() + mins * 60000);
  const { error } = await supabase.from("appointments").insert({
    clinic_id: clinic.id, client_id: clientId, service_id: svc?.id ?? null,
    title: svc?.name || s(f, "title") || "Görüşme",
    starts_at: start.toISOString(), ends_at: end.toISOString(),
    price: s(f, "price") !== "" ? n(f, "price") : svc?.price ?? 0, status: "planli",
  });
  if (error) go(fallback, error.code === "23P01" ? "Bu saatte başka bir randevu var" : "Randevu eklenemedi");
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
  go(back(f, "/app"), error ? (error.code === "23P01" ? "Bu saatte başka bir randevu var" : "Güncellenemedi") : STATUS_MSG[st]);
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
  const { error } = await supabase.from("appointments").update({
    starts_at: start.toISOString(), ends_at: new Date(start.getTime() + len).toISOString(), price: n(f, "price"),
  }).eq("id", s(f, "id"));
  go(fallback, error ? (error.code === "23P01" ? "Bu saatte başka bir randevu var" : "Güncellenemedi") : "Randevu güncellendi");
}

export async function deleteAppointment(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("appointments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/takvim"), "Randevu silindi");
}

// ---------- Notlar ve ölçümler (yalnızca uzman) ----------
export async function addNote(f: FormData) {
  const { supabase, clinic, expert } = await ctx();
  if (!expert) go(back(f, "/app"), "Seans notlarını yalnızca uzman yazabilir");
  const body = s(f, "body");
  if (!body) go(back(f, "/app"), "Not boş olamaz");
  const { error } = await supabase.from("session_notes").insert({
    clinic_id: clinic.id, client_id: s(f, "client_id"), appointment_id: s(f, "appointment_id") || null, body,
  });
  go(back(f, "/app"), error ? "Not kaydedilemedi" : "Not kaydedildi");
}

export async function deleteNote(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("session_notes").delete().eq("id", s(f, "id"));
  go(back(f, "/app"), "Not silindi");
}

export async function addMeasurement(f: FormData) {
  const { supabase, clinic, expert } = await ctx();
  if (!expert) go(back(f, "/app"), "Ölçümleri yalnızca uzman girebilir");
  const row = { weight: num(f, "weight"), waist: num(f, "waist"), fat: num(f, "fat") };
  if (row.weight == null && row.waist == null && row.fat == null) go(back(f, "/app"), "En az bir ölçüm gir");
  const { error } = await supabase.from("measurements").insert({
    clinic_id: clinic.id, client_id: s(f, "client_id"), date: isDate(s(f, "date")) ? s(f, "date") : today(),
    ...row, note: s(f, "note") || null,
  });
  go(back(f, "/app"), error ? "Ölçüm kaydedilemedi, değerleri kontrol et" : "Ölçüm kaydedildi");
}

export async function deleteMeasurement(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("measurements").delete().eq("id", s(f, "id"));
  go(back(f, "/app"), "Ölçüm silindi");
}

// ---------- Hizmetler ----------
export async function addService(f: FormData) {
  const { supabase, clinic } = await ctx();
  const { error } = await supabase.from("services").insert({
    clinic_id: clinic.id, name: s(f, "name"), minutes: n(f, "minutes"), price: n(f, "price"), online: f.get("online") === "on",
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
  const { supabase, clinic } = await ctx();
  const amount = n(f, "amount");
  if (!(amount > 0)) go(back(f, "/app/odemeler"), "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    clinic_id: clinic.id, client_id: s(f, "client_id"), amount, method: s(f, "method") || "Kart",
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
  const { supabase, clinic, role } = await requireClinic();
  if (role !== "owner") go("/app/ayarlar", "Ayarları yalnızca hesap sahibi değiştirebilir");
  const days = f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
  const start = s(f, "work_start"), end = s(f, "work_end");
  const prof = s(f, "profession");
  if (!isTime(start) || !isTime(end) || end <= start) go("/app/ayarlar", "Çalışma saatlerini kontrol et");
  const { error } = await supabase.rpc("update_clinic", {
    p_id: clinic.id, p_name: s(f, "name") || clinic.name, p_profession: prof in PROFESSIONS ? prof : clinic.profession,
    p_days: days, p_start: start, p_end: end, p_booking: f.get("booking") === "on",
  });
  go("/app/ayarlar", error ? "Kaydedilemedi" : "Ayarlar kaydedildi");
}
