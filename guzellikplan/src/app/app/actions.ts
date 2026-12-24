"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCenter, access, KINDS } from "@/lib/center";
import { at, isDate, isTime, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(f.get(k) ?? 0);
const back = (f: FormData, fallback: string) => {
  const b = s(f, "back");
  return b.startsWith("/app") ? b : fallback;
};
function go(path: string, msg: string): never {
  revalidatePath("/app", "layout");
  redirect(path + (path.includes("?") ? "&" : "?") + "m=" + encodeURIComponent(msg));
}
const busyMsg = (code?: string) => (code === "23P01" ? "Bu oda / cihaz o saatte dolu" : "Kaydedilemedi");

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü */
async function ctx() {
  const c = await requireCenter();
  if (!access(c.center).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}

// ---------- Müşteriler ----------
export async function addCustomer(f: FormData) {
  const { supabase, center } = await ctx();
  const name = s(f, "name");
  if (name.length < 2) go(back(f, "/app/musteriler"), "Ad soyad gerekli");
  if (f.get("consent") !== "on") go(back(f, "/app/musteriler"), "Cilt ve uygulama bilgisi tutabilmek için müşterinin açık rızası gerekli");
  const { data, error } = await supabase.from("customers").insert({
    center_id: center.id, name, phone: s(f, "phone") || null, email: s(f, "email") || null,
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
    name: s(f, "name"), phone: s(f, "phone") || null, email: s(f, "email") || null,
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

// ---------- Paketler ----------
export async function addPackage(f: FormData) {
  const { supabase, center } = await ctx();
  const fallback = back(f, "/app/musteriler");
  const { data: svc } = s(f, "service_id")
    ? await supabase.from("services").select("id,name").eq("id", s(f, "service_id")).maybeSingle()
    : { data: null };
  const total = n(f, "total_sessions");
  if (!(total >= 1 && total <= 100)) go(fallback, "Seans sayısı 1 ile 100 arasında olmalı");
  const name = s(f, "name") || (svc ? `${svc.name} · ${total} seans` : `${total} seanslık paket`);
  const { error } = await supabase.from("packages").insert({
    center_id: center.id, customer_id: s(f, "customer_id"), service_id: svc?.id ?? null, name,
    total_sessions: total, price: n(f, "price"), sold_on: isDate(s(f, "sold_on")) ? s(f, "sold_on") : today(),
  });
  go(fallback, error ? "Paket kaydedilemedi" : "Paket satıldı, ücreti müşterinin hesabına yazıldı");
}

export async function deletePackage(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("packages").delete().eq("id", s(f, "id"));
  go(back(f, "/app/musteriler"), error ? "Silinemedi" : "Paket silindi");
}

// ---------- Randevular ----------
export async function addAppointment(f: FormData) {
  const { supabase, center } = await ctx();
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  let customerId = s(f, "customer_id");
  const newName = s(f, "new_name");
  if (!customerId && newName) {
    if (f.get("consent") !== "on") go(fallback, "Yeni müşteri için açık rıza kutusunu işaretle");
    const { data: c } = await supabase.from("customers").insert({
      center_id: center.id, name: newName, phone: s(f, "new_phone") || null, consent_at: new Date().toISOString(),
    }).select("id").single();
    customerId = c?.id ?? "";
  }
  if (!customerId) go(fallback, "Müşteri seç ya da yeni müşteri adı yaz");
  const { data: svc } = s(f, "service_id")
    ? await supabase.from("services").select("*").eq("id", s(f, "service_id")).maybeSingle()
    : { data: null };
  const roomId = s(f, "room_id") || svc?.room_id;
  if (!roomId) go(fallback, "Oda / cihaz seç");
  const pkgId = s(f, "package_id") || null;
  let title = svc?.name || s(f, "title") || "Uygulama";
  if (pkgId) {
    const { data: p } = await supabase.from("packages").select("name,customer_id").eq("id", pkgId).maybeSingle();
    if (!p || p.customer_id !== customerId) go(fallback, "Seçilen paket bu müşteriye ait değil");
    title = p.name;
  }
  const mins = n(f, "minutes") || svc?.minutes || 45;
  const start = new Date(at(date, time));
  const end = new Date(start.getTime() + mins * 60000);
  const { error } = await supabase.from("appointments").insert({
    center_id: center.id, customer_id: customerId, service_id: svc?.id ?? null, room_id: roomId, package_id: pkgId,
    title, starts_at: start.toISOString(), ends_at: end.toISOString(),
    price: pkgId ? 0 : s(f, "price") !== "" ? n(f, "price") : svc?.price ?? 0, status: "planli",
  });
  if (error) go(fallback, error.code === "23P01" ? "Bu oda / cihaz o saatte dolu" : "Randevu eklenemedi");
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
  go(back(f, "/app"), error ? busyMsg(error.code) : STATUS_MSG[st]);
}

export async function moveAppointment(f: FormData) {
  const { supabase } = await ctx();
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  const { data: a } = await supabase.from("appointments").select("starts_at,ends_at,room_id,package_id").eq("id", s(f, "id")).single();
  if (!a) go(fallback, "Randevu bulunamadı");
  const len = new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime();
  const start = new Date(at(date, time));
  const { error } = await supabase.from("appointments").update({
    starts_at: start.toISOString(), ends_at: new Date(start.getTime() + len).toISOString(),
    room_id: s(f, "room_id") || a.room_id, price: a.package_id ? 0 : n(f, "price"),
  }).eq("id", s(f, "id"));
  go(fallback, error ? busyMsg(error.code) : "Randevu güncellendi");
}

export async function deleteAppointment(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("appointments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/takvim"), "Randevu silindi");
}

// ---------- Cilt profili ve uygulama notları (yalnızca uzman) ----------
export async function saveSkin(f: FormData) {
  const { supabase, center, expert } = await ctx();
  if (!expert) go(back(f, "/app"), "Cilt profilini yalnızca uzman görebilir");
  const t = s(f, "skin_type");
  const { error } = await supabase.from("skin_profiles").upsert({
    customer_id: s(f, "customer_id"), center_id: center.id,
    skin_type: ["I", "II", "III", "IV", "V", "VI"].includes(t) ? t : null,
    cautions: s(f, "cautions") || null, updated_at: new Date().toISOString(),
  });
  go(back(f, "/app"), error ? "Cilt profili kaydedilemedi" : "Cilt profili kaydedildi");
}

export async function addNote(f: FormData) {
  const { supabase, center, expert } = await ctx();
  if (!expert) go(back(f, "/app"), "Uygulama notlarını yalnızca uzman yazabilir");
  const row = { area: s(f, "area") || null, settings: s(f, "settings") || null, before_text: s(f, "before_text") || null, after_text: s(f, "after_text") || null };
  if (!row.settings && !row.before_text && !row.after_text) go(back(f, "/app"), "Cihaz ayarı, öncesi veya sonrası notundan en az birini yaz");
  const { error } = await supabase.from("treatment_notes").insert({
    center_id: center.id, customer_id: s(f, "customer_id"), appointment_id: s(f, "appointment_id") || null, ...row,
  });
  go(back(f, "/app"), error ? "Not kaydedilemedi" : "Uygulama notu kaydedildi");
}

export async function deleteNote(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("treatment_notes").delete().eq("id", s(f, "id"));
  go(back(f, "/app"), "Not silindi");
}

// ---------- Hizmetler ve odalar ----------
export async function addService(f: FormData) {
  const { supabase, center } = await ctx();
  const ps = s(f, "package_sessions") ? n(f, "package_sessions") : null;
  const { error } = await supabase.from("services").insert({
    center_id: center.id, name: s(f, "name"), minutes: n(f, "minutes"), price: n(f, "price"),
    room_id: s(f, "room_id") || null, online: f.get("online") === "on",
    package_sessions: ps, package_price: ps && s(f, "package_price") ? n(f, "package_price") : null,
  });
  go("/app/hizmetler", error ? "Hizmet eklenemedi, alanları kontrol et" : "Hizmet eklendi");
}

export async function toggleService(f: FormData) {
  const { supabase } = await ctx();
  const field = s(f, "field") === "online" ? "online" : "active";
  await supabase.from("services").update({ [field]: s(f, "value") === "1" }).eq("id", s(f, "id"));
  go("/app/hizmetler", "Hizmet güncellendi");
}

export async function setServiceRoom(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("services").update({ room_id: s(f, "room_id") || null }).eq("id", s(f, "id"));
  go("/app/hizmetler", error ? "Güncellenemedi" : "Hizmetin odası değişti");
}

export async function addRoom(f: FormData) {
  const { supabase, center, role } = await ctx();
  if (role !== "owner") go("/app/hizmetler", "Oda / cihaz eklemeyi yalnızca hesap sahibi yapabilir");
  const { error } = await supabase.from("rooms").insert({ center_id: center.id, name: s(f, "name") });
  go("/app/hizmetler", error ? "Oda eklenemedi" : "Oda / cihaz eklendi");
}

export async function toggleRoom(f: FormData) {
  const { supabase, role } = await ctx();
  if (role !== "owner") go("/app/hizmetler", "Yalnızca hesap sahibi değiştirebilir");
  await supabase.from("rooms").update({ active: s(f, "value") === "1" }).eq("id", s(f, "id"));
  go("/app/hizmetler", "Oda / cihaz güncellendi");
}

// ---------- Ödemeler ----------
export async function addPayment(f: FormData) {
  const { supabase, center } = await ctx();
  const amount = n(f, "amount");
  if (!(amount > 0)) go(back(f, "/app/odemeler"), "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    center_id: center.id, customer_id: s(f, "customer_id"), package_id: s(f, "package_id") || null, amount,
    method: s(f, "method") || "Kart", date: isDate(s(f, "date")) ? s(f, "date") : today(),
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
  const { supabase, center, role } = await requireCenter();
  if (role !== "owner") go("/app/ayarlar", "Ayarları yalnızca hesap sahibi değiştirebilir");
  const days = f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
  const start = s(f, "work_start"), end = s(f, "work_end");
  const kind = s(f, "kind");
  if (!isTime(start) || !isTime(end) || end <= start) go("/app/ayarlar", "Çalışma saatlerini kontrol et");
  const { error } = await supabase.rpc("update_center", {
    p_id: center.id, p_name: s(f, "name") || center.name, p_kind: kind in KINDS ? kind : center.kind,
    p_days: days, p_start: start, p_end: end, p_booking: f.get("booking") === "on",
  });
  go("/app/ayarlar", error ? "Kaydedilemedi" : "Ayarlar kaydedildi");
}
