"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireFirm, access, type Service } from "@/lib/firm";
import { KINDS, UNIT, addDays, at, fdate, isDate, isTime, localDate, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(s(f, k).replace(",", ".") || 0);
const on = (f: FormData, k: string) => f.get(k) === "on";
const back = (f: FormData, fallback: string) => {
  const b = s(f, "back");
  return b.startsWith("/app") ? b : fallback;
};
function go(path: string, msg: string): never {
  revalidatePath("/app", "layout");
  redirect(path + (path.includes("?") ? "&" : "?") + "m=" + encodeURIComponent(msg));
}
type Err = { code?: string; message?: string } | null;
function why(e: Err, fallback: string): string {
  if (e?.code === "23P01") return "Ekip bu saatte başka bir işte (yol payı dahil). Başka ekip ya da saat seç.";
  if (e?.message?.includes("IZINLI")) return "Ekip o gün izinli. Başka ekip ya da gün seç.";
  if (e?.code === "23505" && e.message?.includes("phone")) return "Bu telefon başka bir müşteride kayıtlı";
  if (e?.code === "23505") return "Bu ad zaten kayıtlı";
  return fallback;
}
const METHODS = ["Kart", "Nakit", "Havale"];
const method = (f: FormData) => (METHODS.includes(s(f, "method")) ? s(f, "method") : null);

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü (veritabanı RLS ile de engeller) */
async function ctx() {
  const c = await requireFirm();
  if (!access(c.firm).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}

// ---------- Müşteriler ----------
const customerRow = (f: FormData) => ({
  name: s(f, "name"), phone: s(f, "phone") || null, company: s(f, "company") || null, email: s(f, "email") || null, note: s(f, "note") || null,
});

export async function addCustomer(f: FormData) {
  const { supabase, firm } = await ctx();
  if (s(f, "name").length < 2) go("/app/musteriler", "Ad soyad gerekli");
  const { data, error } = await supabase.from("customers").insert({
    ...customerRow(f), firm_id: firm.id, consent_at: on(f, "consent") ? new Date().toISOString() : null,
  }).select("id").single();
  if (error || !data) go("/app/musteriler", why(error, "Müşteri eklenemedi"));
  go(`/app/musteriler/${data.id}`, "Müşteri eklendi");
}

export async function updateCustomer(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const { data: old } = await supabase.from("customers").select("consent_at").eq("id", id).maybeSingle();
  const { error } = await supabase.from("customers").update({
    ...customerRow(f), consent_at: on(f, "consent") ? old?.consent_at ?? new Date().toISOString() : null,
  }).eq("id", id);
  go(`/app/musteriler/${id}`, error ? why(error, "Kaydedilemedi, alanları kontrol et") : "Kaydedildi");
}

export async function deleteCustomer(f: FormData) {
  const { supabase, owner } = await requireFirm(); // KVKK silme talebi deneme bitse de yerine getirilebilir
  const id = s(f, "id");
  if (!owner) go(`/app/musteriler/${id}`, "Müşteriyi kalıcı olarak yalnızca firma sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(`/app/musteriler/${id}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("customers").delete().eq("id", id).select("id");
  go("/app/musteriler", error || !data?.length ? "Silinemedi" : "Müşteri ve tüm kayıtları kalıcı olarak silindi");
}

type Db = Awaited<ReturnType<typeof ctx>>["supabase"];
type FirmRow = Awaited<ReturnType<typeof ctx>>["firm"];

// ---------- Adres kartları ----------
const addressRow = (f: FormData) => ({
  label: s(f, "label").slice(0, 40) || "Ev", district: s(f, "district").slice(0, 60) || null, address: s(f, "address").slice(0, 300), size_note: s(f, "size_note").slice(0, 100) || null,
  entry_note: s(f, "entry_note").slice(0, 300) || null, note: s(f, "address_note").slice(0, 300) || null,
});
export async function saveAddress(f: FormData) {
  const { supabase, firm } = await ctx();
  const customer = s(f, "customer_id"), id = s(f, "id"), to = `/app/musteriler/${customer}`, row = addressRow(f);
  if (row.address.length < 5) go(to, "Açık adresi yaz");
  const { error } = id
    ? await supabase.from("addresses").update({ ...row, active: on(f, "active") }).eq("id", id)
    : await supabase.from("addresses").insert({ ...row, firm_id: firm.id, customer_id: customer });
  go(to, error ? "Adres kaydedilemedi, alanları kontrol et" : id ? "Adres kartı güncellendi" : "Adres eklendi");
}

// ---------- İşler ----------
const mins = (f: FormData) => Math.min(720, Math.max(15, Math.round(n(f, "minutes") * 60) || 240)); // form süreyi saat olarak alır
const isBusy = (e: Err) => e?.code === "23P01" || !!e?.message?.includes("IZINLI");

/** Formdaki müşteri ve adres: listeden seçilen, telefonu aynı olan ya da yeni kayıt */
async function customerFor(f: FormData, supabase: Db, firm: FirmRow, fail: string) {
  const name = s(f, "name"), phone = s(f, "phone"), key = phone.replace(/\D/g, "").slice(-10), row = addressRow(f);
  let customer = s(f, "customer_id") || null, address = s(f, "address_id") || null, fresh = false;
  if (!address && row.address.length < 5) go(fail, "Açık adresi yaz");
  if (!customer && key.length === 10) {
    const { data } = await supabase.from("customers").select("id").eq("phone_key", key).maybeSingle();
    customer = data?.id ?? null;
  }
  if (!customer) {
    if (name.length < 2) go(fail, "Müşterinin adını yaz");
    const { data, error } = await supabase.from("customers").insert({ firm_id: firm.id, name: name.slice(0, 100), phone: phone || null, consent_at: on(f, "consent") ? new Date().toISOString() : null }).select("id").single();
    if (error || !data) go(fail, why(error, "Müşteri kaydedilemedi, adı ve telefonu kontrol et"));
    customer = data.id as string; fresh = true;
  }
  const undo = async () => { if (fresh) await supabase.from("customers").delete().eq("id", customer!); }; // yarım kalan kayıt bırakma
  if (!address) {
    const { data, error } = await supabase.from("addresses").insert({ ...row, firm_id: firm.id, customer_id: customer }).select("id").single();
    if (error || !data) { await undo(); go(fail, "Adres kaydedilemedi, alanları kontrol et"); }
    address = data!.id as string;
  }
  return { customer, address, undo };
}

/** Yeni iş: tek seferlik ya da periyodik. Ekip doluysa iş kaybolmaz, ekipsiz kaydedilir. */
export async function addJob(f: FormData) {
  const { supabase, firm } = await ctx();
  const day = s(f, "day"), time = s(f, "time"), every = Math.round(n(f, "every")), days = [...new Set(f.getAll("weekday").map(Number))].filter((d) => d >= 1 && d <= 7);
  const fail = `/app/yeni?gun=${isDate(day) ? day : today()}${s(f, "customer_id") ? `&c=${s(f, "customer_id")}` : ""}`;
  if (!isDate(day) || !isTime(time)) go(fail, "Gün ve saati kontrol et");
  if (every > 0 && !days.length) go(fail, "Tekrarlanacak günleri seç");
  const { data: sv } = await supabase.from("services").select("*").eq("id", s(f, "service_id") || randomUUID()).maybeSingle();
  const service = sv as Service | null, title = s(f, "title").slice(0, 100) || service?.name;
  if (!title) go(fail, "Hizmeti seç ya da işin adını yaz");
  const { customer, address, undo } = await customerFor(f, supabase, firm, fail);
  const team = s(f, "team_id") || null, minutes = mins(f), price = Math.max(0, n(f, "price")), note = s(f, "note").slice(0, 300) || null;
  if (every > 0) {
    const { data, error } = await supabase.rpc("save_plan", {
      p_id: null, p_firm: firm.id,
      p: { customer_id: customer, address_id: address, team_id: team, service_id: service?.id ?? null, title, weekdays: days, every_weeks: every, time, minutes, price, starts_on: day, ends_on: null, note },
    });
    if (error || !data) { await undo(); go(fail, "Periyodik iş kaydedilemedi, alanları kontrol et"); }
    const r = data as { jobs: number; noteam: number };
    go("/app/periyodik", `Periyodik iş açıldı: önümüzdeki 8 haftaya ${r.jobs} iş yazıldı.` + (team && r.noteam ? ` ${r.noteam} tanesinde ekip dolu, Panel'den ekip ata.` : ""));
  }
  const row = {
    firm_id: firm.id, customer_id: customer, address_id: address, service_id: service?.id ?? null, title, qty: service && service.unit !== "is" ? Math.max(1, n(f, "qty")) : 1,
    starts_at: at(day, time), minutes, price, checklist: service?.checklist ?? [], note,
  };
  let { data, error } = await supabase.from("jobs").insert({ ...row, team_id: team }).select("id").single(), msg = "İş eklendi.";
  if (error && isBusy(error)) {
    msg = `Dikkat: ${why(error, "")} İş ekipsiz kaydedildi.`;
    ({ data, error } = await supabase.from("jobs").insert({ ...row, team_id: null }).select("id").single());
  }
  if (error || !data) { await undo(); go(fail, "İş eklenemedi, alanları kontrol et"); }
  go(`/app/is/${data!.id}`, msg);
}

export async function updateJob(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), here = `/app/is/${id}`, day = s(f, "day"), time = s(f, "time");
  if (!isDate(day) || !isTime(time)) go(here, "Gün ve saati kontrol et");
  const { error } = await supabase.from("jobs").update({
    starts_at: at(day, time), minutes: mins(f), team_id: s(f, "team_id") || null, address_id: s(f, "address_id"), title: s(f, "title").slice(0, 100) || "Temizlik", price: Math.max(0, n(f, "price")),
    extra: Math.max(0, n(f, "extra")), extra_note: s(f, "extra_note").slice(0, 100) || null, note: s(f, "note").slice(0, 300) || null,
  }).eq("id", id);
  go(here, error ? why(error, "Kaydedilemedi, alanları kontrol et") : "İş güncellendi");
}

export async function assignTeam(f: FormData) {
  const { supabase } = await ctx();
  const team = s(f, "team_id") || null;
  const { error } = await supabase.from("jobs").update({ team_id: team }).eq("id", s(f, "id"));
  go(back(f, "/app"), error ? why(error, "Ekip atanamadı") : team ? "Ekip atandı" : "İş ekipsiz bırakıldı");
}

const STATUS_MSG: Record<string, string> = { planli: "İş planlandı", basladi: "İş başladı", bitti: "İş bitti, tutar müşterinin hesabına yazıldı", iptal: "İş iptal edildi, ekip o saatte boşaldı" };
export async function setStatus(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "status"), to = back(f, "/app");
  if (!STATUS_MSG[st]) go(to, "Geçersiz durum");
  const { error } = await supabase.from("jobs").update({ status: st, ...(st === "iptal" ? { cancelled_by: "firma" } : {}) }).eq("id", s(f, "id"));
  go(to, error ? why(error, "Güncellenemedi") : STATUS_MSG[st]);
}

export async function toggleDone(id: string, done: number[]) {
  const { supabase } = await ctx();
  const { data } = await supabase.from("jobs").update({ done: [...new Set(done)].sort((a, b) => a - b) }).eq("id", id).select("id");
  return !!data?.length;
}

export async function deleteJob(f: FormData) {
  const { supabase } = await ctx();
  const { data: j } = await supabase.from("jobs").select("starts_at,plan_id").eq("id", s(f, "id")).maybeSingle();
  if (j?.plan_id) go(`/app/is/${s(f, "id")}`, "Periyodik işin tek günü silinmez, iptal et. Tamamen durdurmak için Periyodik işler sayfasını kullan.");
  const { error } = await supabase.from("jobs").delete().eq("id", s(f, "id"));
  go(j ? `/app/takvim?d=${localDate(j.starts_at)}` : "/app/takvim", error ? "Silinemedi" : "İş silindi");
}

// ---------- Periyodik işler ----------
export async function updatePlan(f: FormData) {
  const { supabase, firm } = await ctx();
  const days = [...new Set(f.getAll("weekday").map(Number))].filter((d) => d >= 1 && d <= 7), a = s(f, "starts_on"), b = s(f, "ends_on");
  if (!days.length) go("/app/periyodik", "En az bir gün seç");
  if (!isDate(a) || !isTime(s(f, "time")) || (b && (!isDate(b) || b < a))) go("/app/periyodik", "Tarih ve saati kontrol et");
  const { data, error } = await supabase.rpc("save_plan", {
    p_id: s(f, "id"), p_firm: firm.id,
    p: { address_id: s(f, "address_id"), team_id: s(f, "team_id") || null, title: s(f, "title").slice(0, 100) || "Temizlik", weekdays: days, every_weeks: Math.round(n(f, "every")) || 1, time: s(f, "time"), minutes: mins(f), price: Math.max(0, n(f, "price")), starts_on: a, ends_on: b || null, note: s(f, "note").slice(0, 300), active: true },
  });
  if (error || !data) go("/app/periyodik", "Kaydedilemedi, alanları kontrol et");
  const r = data as { jobs: number; noteam: number };
  go("/app/periyodik", `Kaydedildi. Bundan sonraki işler yeniden yazıldı (${r.jobs} iş).${r.noteam && s(f, "team_id") ? ` ${r.noteam} tanesinde ekip dolu, Panel'den ekip ata.` : ""}`);
}
/** Gelecekteki işleri takvimden kaldırır; geçmiş ve elle değiştirilen günler kalır */
export async function stopPlan(f: FormData) {
  const { supabase, firm } = await ctx();
  const { data: p } = await supabase.from("plans").select("*").eq("id", s(f, "id")).maybeSingle();
  if (!p) go("/app/periyodik", "Periyodik iş bulunamadı");
  const { error } = await supabase.rpc("save_plan", { p_id: p.id, p_firm: firm.id, p: { ...p, active: false } });
  go("/app/periyodik", error ? "Durdurulamadı, tekrar dene" : "Periyodik iş durduruldu, gelecekteki işleri takvimden kalktı");
}

// ---------- Ekipler ----------
const OWNER_ONLY = "Bunu yalnızca firma sahibi değiştirebilir";
export async function saveTeam(f: FormData) {
  const { supabase, firm, owner } = await ctx();
  if (!owner) go("/app/ekipler", OWNER_ONLY);
  const id = s(f, "id"), row = { name: s(f, "name").slice(0, 40), members: s(f, "members").slice(0, 200) || null, phone: s(f, "phone").slice(0, 30) || null, online: on(f, "online") };
  if (!row.name) go("/app/ekipler", "Ekip adını yaz");
  const active = !id || on(f, "active");
  const { error } = id ? await supabase.from("teams").update({ ...row, active }).eq("id", id) : await supabase.from("teams").insert({ ...row, firm_id: firm.id, sort: Math.round(n(f, "sort")) });
  if (error) go("/app/ekipler", why(error, "Kaydedilemedi, alanları kontrol et"));
  if (!active) {
    const { data } = await supabase.from("jobs").update({ team_id: null }).eq("team_id", id).in("status", ["talep", "planli"]).gt("starts_at", new Date().toISOString()).select("id");
    await supabase.from("plans").update({ team_id: null }).eq("team_id", id);
    go("/app/ekipler", `Ekip kapatıldı.${data?.length ? ` ${data.length} işi ekipsiz kaldı, Panel'den ata.` : ""}`);
  }
  go("/app/ekipler", id ? "Ekip güncellendi" : "Ekip eklendi");
}
/** Ekip bağlantısı yanlış kişinin eline geçtiyse ya da biri işten ayrıldıysa yenilenir */
export async function renewLink(f: FormData) {
  const { supabase, owner } = await ctx();
  if (!owner) go("/app/ekipler", OWNER_ONLY);
  const { error } = await supabase.from("teams").update({ token: randomUUID() }).eq("id", s(f, "id"));
  go("/app/ekipler", error ? "Yenilenemedi" : "Bağlantı yenilendi, eskisi artık açılmaz. Yenisini ekibe gönder.");
}
export async function addLeave(f: FormData) {
  const { supabase, firm } = await ctx();
  const a = s(f, "starts"), b = s(f, "ends") || a, team = s(f, "team_id") || null;
  if (!isDate(a) || !isDate(b) || b < a) go("/app/ekipler", "İzin tarihlerini kontrol et");
  const { error } = await supabase.from("leaves").insert({ firm_id: firm.id, team_id: team, starts: a, ends: b, note: s(f, "note").slice(0, 100) || null });
  if (error) go("/app/ekipler", "Eklenemedi, tarihleri kontrol et");
  let q = supabase.from("jobs").update({ team_id: null }).in("status", ["talep", "planli"]).gte("starts_at", at(a, "00:00")).lt("starts_at", at(addDays(b, 1), "00:00")).not("team_id", "is", null);
  if (team) q = q.eq("team_id", team);
  const { data } = await q.select("id");
  go("/app/ekipler", `İzin eklendi: ${fdate(a)}${b > a ? ` – ${fdate(b)}` : ""}.${data?.length ? ` ${data.length} iş ekipsiz kaldı, Panel'den ekip ata ya da gününü değiştir.` : ""}`);
}
export async function deleteLeave(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("leaves").delete().eq("id", s(f, "id"));
  go("/app/ekipler", error ? "Silinemedi" : "İzin silindi");
}

// ---------- Hizmetler ----------
export async function saveService(f: FormData) {
  const { supabase, firm, owner } = await ctx();
  if (!owner) go("/app/hizmetler", OWNER_ONLY);
  const id = s(f, "id"), unit = s(f, "unit") in UNIT ? s(f, "unit") : "is";
  const row = {
    name: s(f, "name").slice(0, 80), unit, price: Math.max(0, n(f, "price")), min_price: unit === "is" ? 0 : Math.max(0, n(f, "min_price")), minutes: mins(f), unit_minutes: unit === "is" ? 0 : Math.max(0, n(f, "unit_minutes")),
    checklist: s(f, "checklist").split("\n").map((x) => x.trim().slice(0, 120)).filter(Boolean).slice(0, 40), info: s(f, "info").slice(0, 200) || null, online: on(f, "online"),
  };
  if (row.name.length < 2) go("/app/hizmetler", "Hizmetin adını yaz");
  const { error } = id ? await supabase.from("services").update({ ...row, active: on(f, "active") }).eq("id", id) : await supabase.from("services").insert({ ...row, firm_id: firm.id, sort: Math.round(n(f, "sort")) });
  go("/app/hizmetler", error ? why(error, "Kaydedilemedi, alanları kontrol et") : id ? "Hizmet güncellendi. Açılmış işlerin fiyatı değişmez." : "Hizmet eklendi");
}

// ---------- Tahsilat ----------
export async function addPayment(f: FormData) {
  const { supabase, firm } = await ctx();
  const to = back(f, "/app/odemeler"), amount = n(f, "amount"), iade = s(f, "kind") === "iade";
  if (!(amount > 0)) go(to, "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    firm_id: firm.id, customer_id: s(f, "customer_id"), job_id: s(f, "job_id") || null, kind: iade ? "iade" : "odeme", amount, method: method(f) ?? "Nakit", date: isDate(s(f, "date")) ? s(f, "date") : today(),
  });
  go(to, error ? "Ödeme kaydedilemedi" : iade ? "İade kaydedildi" : "Ödeme kaydedildi");
}
export async function deletePayment(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("payments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/odemeler"), error ? "Silinemedi" : "Ödeme silindi");
}
/** Ekibin kapıda aldığı nakit ofise teslim edildi */
export async function handOver(f: FormData) {
  const { supabase } = await ctx();
  const { data, error } = await supabase.from("payments").update({ handed_at: new Date().toISOString() }).eq("team_id", s(f, "team_id")).eq("method", "Nakit").is("handed_at", null).lte("created_at", s(f, "until")).select("id");
  go(back(f, "/app/odemeler"), error || !data?.length ? "Teslim alınacak nakit yok" : `Nakit teslim alındı (${data.length} tahsilat)`);
}

// ---------- Ayarlar ----------
export async function updateSettings(f: FormData) {
  const { supabase, firm, owner } = await ctx();
  if (!owner) go("/app/ayarlar", OWNER_ONLY);
  const kind = s(f, "kind"), a = s(f, "work_start"), b = s(f, "work_end"), days = f.getAll("work_day").map(Number);
  if (!isTime(a) || !isTime(b) || b <= a) go("/app/ayarlar", "Mesai saatlerini kontrol et");
  const { error } = await supabase.rpc("update_firm", {
    p_id: firm.id,
    p: {
      name: s(f, "name") || firm.name, kind: kind in KINDS ? kind : firm.kind, phone: s(f, "phone"), about: s(f, "about").slice(0, 600), districts: s(f, "districts").split(/[,\n]/).map((x) => x.trim()).filter(Boolean).join(", ").slice(0, 600),
      booking_enabled: on(f, "booking"), auto_confirm: on(f, "auto_confirm"), work_start: a, work_end: b, work_days: days, travel_min: n(f, "travel_min"), notice_hours: n(f, "notice_hours"),
      ahead_days: n(f, "ahead_days"), cancel_hours: n(f, "cancel_hours"), payment_note: s(f, "payment_note").slice(0, 300),
    },
  });
  go("/app/ayarlar", error ? "Kaydedilemedi, sayıları kontrol et" : "Ayarlar kaydedildi");
}
