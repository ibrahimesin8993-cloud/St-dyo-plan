"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireClinic, access, KINDS, SPECIES } from "@/lib/clinic";
import { addDays, at, isDate, isTime, localDate, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(f.get(k) ?? 0);
const num = (f: FormData, k: string) => (s(f, k) === "" ? null : Number(s(f, k).replace(",", ".")));
const opt = (f: FormData, k: string) => s(f, k) || null;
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

function petFields(f: FormData) {
  const species = s(f, "species");
  const chip = s(f, "microchip").replace(/\s/g, "");
  return {
    name: s(f, "pet_name"),
    species: species in SPECIES ? species : "diger",
    breed: opt(f, "breed"),
    sex: ["disi", "erkek"].includes(s(f, "sex")) ? s(f, "sex") : null,
    neutered: f.get("neutered") === "on",
    birth_date: isDate(s(f, "birth_date")) ? s(f, "birth_date") : null,
    color: opt(f, "color"),
    microchip: chip || null,
    note: opt(f, "pet_note"),
  };
}

// ---------- Hayvan sahipleri ----------
export async function addClient(f: FormData) {
  const { supabase, clinic } = await ctx();
  const name = s(f, "name");
  const fb = back(f, "/app/sahipler");
  if (name.length < 2) go(fb, "Ad soyad gerekli");
  if (f.get("consent") !== "on") go(fb, "Hayvan sahibini aydınlatıp iletişim iznini aldığını işaretlemelisin");
  const { data, error } = await supabase.from("clients").insert({
    clinic_id: clinic.id, name, phone: opt(f, "phone"), email: opt(f, "email"), address: opt(f, "address"),
    note: opt(f, "note"), consent_at: new Date().toISOString(),
  }).select("id").single();
  if (error || !data) go(fb, "Hayvan sahibi eklenemedi");
  if (s(f, "pet_name")) {
    const { error: pe } = await supabase.from("pets").insert({ clinic_id: clinic.id, client_id: data.id, ...petFields(f) });
    if (pe) go(`/app/sahipler/${data.id}`, "Sahip eklendi ama hayvan eklenemedi (mikroçip 9-15 rakam olmalı)");
  }
  go(`/app/sahipler/${data.id}`, "Hayvan sahibi eklendi");
}

export async function updateClient(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  if (s(f, "name").length < 2) go(`/app/sahipler/${id}`, "Ad soyad gerekli");
  const { error } = await supabase.from("clients").update({
    name: s(f, "name"), phone: opt(f, "phone"), email: opt(f, "email"), address: opt(f, "address"), note: opt(f, "note"),
  }).eq("id", id);
  go(`/app/sahipler/${id}`, error ? "Kaydedilemedi" : "Kaydedildi");
}

export async function deleteClient(f: FormData) {
  const { supabase } = await ctx();
  if (s(f, "confirm") !== "SİL") go(`/app/sahipler/${s(f, "id")}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { error } = await supabase.from("clients").delete().eq("id", s(f, "id"));
  go("/app/sahipler", error ? "Silinemedi" : "Hayvan sahibi, hayvanları ve tüm kayıtları kalıcı olarak silindi");
}

// ---------- Hayvanlar ----------
export async function addPet(f: FormData) {
  const { supabase, clinic } = await ctx();
  const cid = s(f, "client_id");
  const p = petFields(f);
  if (!p.name) go(back(f, `/app/sahipler/${cid}`), "Hayvanın adını yaz");
  const { data, error } = await supabase.from("pets").insert({ clinic_id: clinic.id, client_id: cid, ...p }).select("id").single();
  if (error || !data) go(back(f, `/app/sahipler/${cid}`), "Hayvan eklenemedi (mikroçip 9-15 rakam olmalı)");
  go(`/app/hayvanlar/${data.id}`, "Hayvan kartı oluşturuldu");
}

export async function updatePet(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const p = petFields(f);
  if (!p.name) go(`/app/hayvanlar/${id}`, "Hayvanın adını yaz");
  const { error } = await supabase.from("pets").update({ ...p, deceased: f.get("deceased") === "on" }).eq("id", id);
  go(`/app/hayvanlar/${id}`, error ? "Kaydedilemedi (mikroçip 9-15 rakam olmalı)" : "Hayvan kartı kaydedildi");
}

export async function deletePet(f: FormData) {
  const { supabase } = await ctx();
  const { data: p } = await supabase.from("pets").select("client_id").eq("id", s(f, "id")).maybeSingle();
  if (s(f, "confirm") !== "SİL") go(`/app/hayvanlar/${s(f, "id")}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { error } = await supabase.from("pets").delete().eq("id", s(f, "id"));
  go(p ? `/app/sahipler/${p.client_id}` : "/app/sahipler", error ? "Silinemedi" : "Hayvan ve tüm kayıtları silindi");
}

// ---------- Randevular ----------
export async function addAppointment(f: FormData) {
  const { supabase, clinic } = await ctx();
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  let petId = s(f, "pet_id");
  let clientId = "";
  if (petId) {
    const { data: p } = await supabase.from("pets").select("client_id").eq("id", petId).maybeSingle();
    clientId = p?.client_id ?? "";
    if (!clientId) petId = "";
  } else if (s(f, "new_owner") && s(f, "new_pet")) {
    if (f.get("consent") !== "on") go(fallback, "Yeni hayvan sahibi için iletişim izni kutusunu işaretle");
    const { data: c } = await supabase.from("clients").insert({
      clinic_id: clinic.id, name: s(f, "new_owner"), phone: opt(f, "new_phone"), consent_at: new Date().toISOString(),
    }).select("id").single();
    if (c) {
      const sp = s(f, "new_species");
      const { data: p } = await supabase.from("pets").insert({
        clinic_id: clinic.id, client_id: c.id, name: s(f, "new_pet"), species: sp in SPECIES ? sp : "diger",
      }).select("id").single();
      clientId = c.id;
      petId = p?.id ?? "";
    }
  }
  if (!petId || !clientId) go(fallback, "Hayvan seç ya da yeni sahip ve hayvan adı yaz");
  const { data: svc } = s(f, "service_id")
    ? await supabase.from("services").select("*").eq("id", s(f, "service_id")).maybeSingle()
    : { data: null };
  const mins = n(f, "minutes") || svc?.minutes || 30;
  const start = new Date(at(date, time));
  const end = new Date(start.getTime() + mins * 60000);
  const { error } = await supabase.from("appointments").insert({
    clinic_id: clinic.id, client_id: clientId, pet_id: petId, service_id: svc?.id ?? null,
    lane: svc?.lane ?? (s(f, "lane") === "kuafor" ? "kuafor" : "hekim"),
    title: svc?.name || s(f, "title") || "Muayene",
    starts_at: start.toISOString(), ends_at: end.toISOString(),
    price: s(f, "price") !== "" ? n(f, "price") : svc?.price ?? 0, status: "planli",
  });
  if (error) go(fallback, error.code === "23P01" ? "Bu saatte bu takvimde başka bir randevu var" : "Randevu eklenemedi");
  go(fallback, "Randevu eklendi");
}

const STATUS_MSG: Record<string, string> = {
  planli: "Randevu onaylandı", geldi: "Geldi olarak işaretlendi", gelmedi: "Gelmedi olarak işaretlendi", iptal: "Randevu iptal edildi",
};
export async function setStatus(f: FormData) {
  const { supabase, clinic } = await ctx();
  const st = s(f, "status");
  const fb = back(f, "/app");
  if (!STATUS_MSG[st]) go(fb, "Geçersiz durum");
  const { data: a, error } = await supabase.from("appointments").update({ status: st }).eq("id", s(f, "id"))
    .select("id,client_id,pet_id,service_id,starts_at").maybeSingle();
  if (error || !a) go(fb, error?.code === "23P01" ? "Bu saatte başka bir randevu var" : "Güncellenemedi");
  // Aşı hizmetiyse: geldi → aşı kaydı + sonraki doz tarihi
  if (st === "geldi" && a.pet_id && a.service_id) {
    const { data: svc } = await supabase.from("services").select("name,vaccine_days").eq("id", a.service_id).maybeSingle();
    if (svc?.vaccine_days) {
      const d = localDate(a.starts_at);
      const { error: ve } = await supabase.from("vaccinations").insert({
        clinic_id: clinic.id, client_id: a.client_id, pet_id: a.pet_id, appointment_id: a.id,
        vaccine: svc.name, given_on: d, next_due: addDays(d, svc.vaccine_days),
      });
      if (!ve) go(fb, `Geldi olarak işaretlendi. Aşı kaydedildi, sonraki doz ${addDays(d, svc.vaccine_days).split("-").reverse().join(".")}`);
    }
  }
  go(fb, STATUS_MSG[st]);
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

// ---------- Aşılar ----------
export async function addVaccination(f: FormData) {
  const { supabase, clinic } = await ctx();
  const petId = s(f, "pet_id");
  const fb = back(f, `/app/hayvanlar/${petId}`);
  const { data: p } = await supabase.from("pets").select("client_id").eq("id", petId).maybeSingle();
  if (!p) go(fb, "Hayvan bulunamadı");
  if (!s(f, "vaccine")) go(fb, "Aşı adını yaz");
  const given = isDate(s(f, "given_on")) ? s(f, "given_on") : today();
  const due = isDate(s(f, "next_due")) ? s(f, "next_due") : null;
  if (due && due <= given) go(fb, "Sonraki doz tarihi uygulama tarihinden sonra olmalı");
  const { error } = await supabase.from("vaccinations").insert({
    clinic_id: clinic.id, client_id: p.client_id, pet_id: petId, vaccine: s(f, "vaccine"), given_on: given, next_due: due, lot: opt(f, "lot"),
  });
  go(fb, error ? "Aşı kaydedilemedi" : "Aşı kaydedildi");
}

export async function deleteVaccination(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("vaccinations").delete().eq("id", s(f, "id"));
  go(back(f, "/app/asilar"), "Aşı kaydı silindi");
}

export async function markReminded(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("vaccinations").update({ reminded_at: s(f, "undo") ? null : new Date().toISOString() }).eq("id", s(f, "id"));
  go(back(f, "/app/asilar"), error ? "Güncellenemedi" : s(f, "undo") ? "Hatırlatma işareti kaldırıldı" : "Hatırlatıldı olarak işaretlendi");
}

// ---------- Muayene notları (yalnızca hekim) ----------
export async function addExam(f: FormData) {
  const { supabase, clinic, vet } = await ctx();
  const petId = s(f, "pet_id");
  const fb = back(f, `/app/hayvanlar/${petId}`);
  if (!vet) go(fb, "Muayene notlarını yalnızca hekim yazabilir");
  const { data: p } = await supabase.from("pets").select("client_id").eq("id", petId).maybeSingle();
  if (!p) go(fb, "Hayvan bulunamadı");
  const row = {
    complaint: opt(f, "complaint"), findings: opt(f, "findings"), diagnosis: opt(f, "diagnosis"), treatment: opt(f, "treatment"),
    weight: num(f, "weight"), temperature: num(f, "temperature"),
  };
  if (Object.values(row).every((v) => v == null)) go(fb, "Muayene notu boş olamaz");
  const { error } = await supabase.from("exam_notes").insert({
    clinic_id: clinic.id, client_id: p.client_id, pet_id: petId, appointment_id: s(f, "appointment_id") || null,
    date: isDate(s(f, "date")) ? s(f, "date") : today(), ...row,
  });
  go(fb, error ? "Muayene notu kaydedilemedi, kilo ve ateşi kontrol et" : "Muayene notu kaydedildi");
}

export async function deleteExam(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("exam_notes").delete().eq("id", s(f, "id"));
  go(back(f, "/app"), "Muayene notu silindi");
}

// ---------- Hizmetler ----------
export async function addService(f: FormData) {
  const { supabase, clinic } = await ctx();
  const vd = n(f, "vaccine_days");
  const { error } = await supabase.from("services").insert({
    clinic_id: clinic.id, name: s(f, "name"), minutes: n(f, "minutes"), price: n(f, "price"),
    lane: s(f, "lane") === "kuafor" ? "kuafor" : "hekim", vaccine_days: vd > 0 ? vd : null, online: f.get("online") === "on",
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
    date: isDate(s(f, "date")) ? s(f, "date") : today(), note: opt(f, "note"),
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
  const kind = s(f, "kind");
  if (!isTime(start) || !isTime(end) || end <= start) go("/app/ayarlar", "Çalışma saatlerini kontrol et");
  const { error } = await supabase.rpc("update_clinic", {
    p_id: clinic.id, p_name: s(f, "name") || clinic.name, p_kind: kind in KINDS ? kind : clinic.kind, p_phone: s(f, "phone"),
    p_days: days, p_start: start, p_end: end, p_booking: f.get("booking") === "on",
  });
  go("/app/ayarlar", error ? "Kaydedilemedi" : "Ayarlar kaydedildi");
}
