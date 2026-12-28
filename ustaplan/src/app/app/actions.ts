"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireFirm, access, type Item, type Service } from "@/lib/firm";
import { KINDS, PRICING, VATS, addDays, at, fdate, isDate, isTime, localDate, today } from "@/lib/util";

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
  if (e?.message?.includes("KILITLI")) return "Onaylanan teklif değiştirilemez. Önce onayı geri al ya da kopyasını çıkar.";
  if (e?.message?.includes("ISE_DONDU")) return "Bu teklif işe çevrilmiş. Değişikliği iş emrinde yap.";
  if (e?.message?.includes("IZINLI")) return "Ekip o günlerde izinli. Başka ekip ya da gün seç.";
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
  label: s(f, "label").slice(0, 40) || "Ev", district: s(f, "district").slice(0, 60) || null, address: s(f, "address").slice(0, 300),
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
const mins = (f: FormData) => Math.min(720, Math.max(15, Math.round(n(f, "minutes") * 60) || 60)); // form süreyi saat olarak alır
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

const int = (f: FormData, k: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n(f, k)) || min));
const vatOf = (f: FormData) => (Math.round(n(f, "vat")) in VATS ? Math.round(n(f, "vat")) : 0);

/** Yeni iş. Ekip doluysa iş kaybolmaz, ekipsiz kaydedilir. */
export async function addJob(f: FormData) {
  const { supabase, firm } = await ctx();
  const day = s(f, "day"), time = s(f, "time"), warranty = s(f, "warranty_of") || null;
  const fail = `/app/yeni?gun=${isDate(day) ? day : today()}${warranty ? `&garanti=${warranty}` : s(f, "customer_id") ? `&c=${s(f, "customer_id")}` : ""}`;
  if (!isDate(day) || !isTime(time)) go(fail, "Gün ve saati kontrol et");
  const { data: sv } = await supabase.from("services").select("*").eq("id", s(f, "service_id") || randomUUID()).maybeSingle();
  const service = sv as Service | null, title = s(f, "title").slice(0, 100) || service?.name;
  if (!title) go(fail, "Hizmeti seç ya da işin adını yaz");
  const { customer, address, undo } = await customerFor(f, supabase, firm, fail);
  const price = Math.max(0, n(f, "price"));
  const row = {
    firm_id: firm.id, customer_id: customer, address_id: address, service_id: service?.id ?? null, device_id: s(f, "device_id") || null, warranty_of: warranty, source: warranty ? "garanti" : "telefon", title,
    starts_at: at(day, time), minutes: mins(f), days: int(f, "days", 1, 60), warranty_months: warranty ? 0 : service?.warranty_months ?? (price > 0 ? firm.warranty_months : 0), checklist: service?.checklist ?? [], note: s(f, "note").slice(0, 500) || null,
  };
  let { data, error } = await supabase.from("jobs").insert({ ...row, team_id: s(f, "team_id") || null }).select("id").single(), msg = "İş eklendi.";
  if (error && isBusy(error)) {
    msg = `Dikkat: ${why(error, "")} İş ekipsiz kaydedildi.`;
    ({ data, error } = await supabase.from("jobs").insert({ ...row, team_id: null }).select("id").single());
  }
  if (error || !data) { await undo(); go(fail, "İş eklenemedi, alanları kontrol et"); }
  const id = data!.id as string;
  if (price > 0) {
    const { error: e2 } = await supabase.from("job_items").insert({ firm_id: firm.id, job_id: id, name: title, price, sort: 1 });
    if (e2) msg += " Tutar yazılamadı, aşağıdan kalem ekle.";
  }
  go(`/app/is/${id}`, msg);
}

export async function updateJob(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), here = `/app/is/${id}`, day = s(f, "day"), time = s(f, "time");
  if (!isDate(day) || !isTime(time)) go(here, "Gün ve saati kontrol et");
  const { error } = await supabase.from("jobs").update({
    starts_at: at(day, time), minutes: mins(f), days: int(f, "days", 1, 60), team_id: s(f, "team_id") || null, address_id: s(f, "address_id"), device_id: s(f, "device_id") || null,
    title: s(f, "title").slice(0, 100) || "İş", note: s(f, "note").slice(0, 500) || null, report: s(f, "report").slice(0, 500) || null,
  }).eq("id", id);
  go(here, error ? why(error, "Kaydedilemedi, alanları kontrol et") : "İş güncellendi");
}

/** Formdaki kalemler (JSON) → temizlenmiş satırlar; bozuksa null */
function itemsOf(f: FormData): Item[] | null {
  let raw: unknown;
  try { raw = JSON.parse(s(f, "items") || "[]"); } catch { return null; }
  if (!Array.isArray(raw) || raw.length > 100) return null;
  const num = (v: unknown) => Math.max(0, Number(String(v ?? "").replace(",", ".")) || 0);
  return (raw as Record<string, unknown>[]).map((i) => ({
    ...(i.id ? { id: String(i.id) } : {}), kind: i.kind === "malzeme" ? "malzeme" : "iscilik", material_id: i.material_id ? String(i.material_id) : null, name: String(i.name ?? "").trim().slice(0, 120), qty: num(i.qty),
    unit: String(i.unit ?? "").trim().slice(0, 12) || "adet", price: num(i.price), cost: num(i.cost), warranty_months: Math.min(120, Math.round(num(i.warranty_months))), serial: String(i.serial ?? "").trim().slice(0, 60),
  })).filter((i) => i.name && i.qty > 0);
}

export async function saveItems(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), here = `/app/is/${id}`, items = itemsOf(f), known = s(f, "known").split(",").filter(Boolean);
  if (!items) go(here, "Kalemler okunamadı, tekrar dene");
  const { error } = await supabase.rpc("save_items", { p_job: id, p_known: known, p: { items, vat: vatOf(f), discount: Math.max(0, n(f, "discount")), warranty_months: Math.min(120, Math.max(0, Math.round(n(f, "warranty_months")))) } });
  go(here, error ? "Kaydedilemedi, miktar ve fiyatları kontrol et" : "Hesap güncellendi");
}

// ---------- Teklifler ----------
export async function saveQuote(f: FormData) {
  const { supabase, firm } = await ctx();
  const id = s(f, "id") || null, items = itemsOf(f), valid = s(f, "valid_until"), title = s(f, "title").slice(0, 100);
  const fail = id ? `/app/teklifler/${id}` : `/app/teklifler/yeni${s(f, "customer_id") ? `?c=${s(f, "customer_id")}` : ""}`;
  if (!title) go(fail, "Teklifin konusunu yaz");
  if (!items?.length) go(fail, "En az bir kalem ekle");
  if (!isDate(valid)) go(fail, "Geçerlilik tarihini kontrol et");
  const who = id ? null : await customerFor(f, supabase, firm, fail);
  const { data, error } = await supabase.rpc("save_quote", {
    p_id: id, p_firm: firm.id,
    p: {
      customer_id: who?.customer, address_id: who?.address, title, items, vat: vatOf(f), discount: Math.max(0, n(f, "discount")), valid_until: valid, days: int(f, "days", 1, 60),
      warranty_months: Math.min(120, Math.max(0, Math.round(n(f, "warranty_months")))), note: s(f, "note").slice(0, 1000),
    },
  });
  if (error || !data) { await who?.undo(); go(fail, why(error, "Teklif kaydedilemedi, alanları kontrol et")); }
  go(`/app/teklifler/${data}`, id ? "Teklif güncellendi. Müşterinin bağlantısı yeni halini gösterir." : "Teklif kaydedildi. Göndermeye hazırsan aşağıdan ilerle.");
}

const QUOTE_MSG: Record<string, string> = { taslak: "Teklif taslağa alındı, müşteri bağlantıdan göremez", gonderildi: "Teklif açıldı. Şimdi WhatsApp'tan gönder.", onaylandi: "Teklif onaylandı. İş gününü belirle.", reddedildi: "Teklif reddedildi olarak işaretlendi" };
export async function setQuoteStatus(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), st = s(f, "status"), to = `/app/teklifler/${id}`;
  if (!QUOTE_MSG[st]) go(to, "Geçersiz durum");
  const { error } = await supabase.from("quotes").update({ status: st }).eq("id", id);
  go(to, error ? why(error, "Güncellenemedi") : QUOTE_MSG[st]);
}

export async function copyQuote(f: FormData) {
  const { supabase, firm } = await ctx();
  const id = s(f, "id"), to = `/app/teklifler/${id}`;
  const [{ data: q }, { data: items }] = await Promise.all([supabase.from("quotes").select("*").eq("id", id).maybeSingle(), supabase.from("quote_items").select("kind,material_id,name,qty,unit,price,cost,warranty_months").eq("quote_id", id).order("sort")]);
  if (!q || !items) go("/app/teklifler", "Teklif bulunamadı");
  const { data, error } = await supabase.rpc("save_quote", { p_id: null, p_firm: firm.id, p: { ...q, items, valid_until: addDays(today(), firm.quote_days) } });
  if (error || !data) go(to, "Kopyalanamadı, tekrar dene");
  go(`/app/teklifler/${data}`, "Kopyası taslak olarak açıldı");
}

export async function deleteQuote(f: FormData) {
  const { supabase } = await ctx();
  const { data, error } = await supabase.from("quotes").delete().eq("id", s(f, "id")).select("id");
  go(error || !data?.length ? `/app/teklifler/${s(f, "id")}` : "/app/teklifler", error || !data?.length ? "Silinemedi. Onaylanan teklif silinmez." : "Teklif silindi");
}

/** Onaylanan teklif → iş emri. Ekip doluysa iş ekipsiz açılır. */
export async function convertQuote(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), to = `/app/teklifler/${id}`, day = s(f, "day"), time = s(f, "time");
  if (!isDate(day) || !isTime(time)) go(to, "Gün ve saati kontrol et");
  const p = { p_quote: id, p_team: s(f, "team_id") || null, p_start: at(day, time), p_minutes: mins(f), p_days: int(f, "days", 1, 60), p_note: s(f, "note").slice(0, 500) };
  let { data, error } = await supabase.rpc("quote_to_job", p), msg = "İş emri açıldı. Kalemler ve kapora tekliften geldi.";
  if (error && isBusy(error)) {
    msg = `Dikkat: ${why(error, "")} İş emri ekipsiz açıldı.`;
    ({ data, error } = await supabase.rpc("quote_to_job", { ...p, p_team: null }));
  }
  if (error || !data) go(to, "İşe çevrilemedi. Teklif onaylı mı, alanlar doğru mu kontrol et.");
  go(`/app/is/${data}`, msg);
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
  const { data: j } = await supabase.from("jobs").select("starts_at").eq("id", s(f, "id")).maybeSingle();
  const { error } = await supabase.from("jobs").delete().eq("id", s(f, "id"));
  go(j ? `/app/takvim?d=${localDate(j.starts_at)}` : "/app/takvim", error ? "Silinemedi" : "İş silindi");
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
  let q = supabase.from("jobs").update({ team_id: null }).in("status", ["talep", "planli"]).lt("starts_at", at(addDays(b, 1), "00:00")).not("team_id", "is", null);
  q = team ? q.eq("team_id", team).gte("last_day", a) : q.gte("starts_at", at(a, "00:00")); // firma tatilinde yalnızca o gün başlayacak işler etkilenir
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
  const id = s(f, "id");
  const row = {
    name: s(f, "name").slice(0, 80), pricing: s(f, "pricing") in PRICING ? s(f, "pricing") : "sabit", price: Math.max(0, n(f, "price")), minutes: mins(f), warranty_months: Math.min(120, Math.max(0, Math.round(n(f, "warranty_months")))),
    checklist: s(f, "checklist").split("\n").map((x) => x.trim().slice(0, 120)).filter(Boolean).slice(0, 40), info: s(f, "info").slice(0, 200) || null, online: on(f, "online"),
  };
  if (row.name.length < 2) go("/app/hizmetler", "Hizmetin adını yaz");
  const { error } = id ? await supabase.from("services").update({ ...row, active: on(f, "active") }).eq("id", id) : await supabase.from("services").insert({ ...row, firm_id: firm.id, sort: Math.round(n(f, "sort")) });
  go("/app/hizmetler", error ? why(error, "Kaydedilemedi, alanları kontrol et") : id ? "Hizmet güncellendi. Açılmış işlerin fiyatı değişmez." : "Hizmet eklendi");
}

// ---------- Malzeme ve stok ----------
export async function saveMaterial(f: FormData) {
  const { supabase, firm } = await ctx();
  const id = s(f, "id"), first = n(f, "stock");
  const row = {
    name: s(f, "name").slice(0, 100), unit: s(f, "unit").slice(0, 12) || "adet", cost: Math.max(0, n(f, "cost")), price: Math.max(0, n(f, "price")), min_stock: Math.max(0, n(f, "min_stock")), warranty_months: Math.min(120, Math.max(0, Math.round(n(f, "warranty_months")))),
  };
  if (row.name.length < 2) go("/app/malzeme", "Malzemenin adını yaz");
  if (id) {
    const { error } = await supabase.from("materials").update({ ...row, active: on(f, "active") }).eq("id", id);
    go("/app/malzeme", error ? why(error, "Kaydedilemedi, alanları kontrol et") : "Malzeme güncellendi. Yazılmış teklif ve işlerin fiyatı değişmez.");
  }
  const { data, error } = await supabase.from("materials").insert({ ...row, firm_id: firm.id }).select("id").single();
  if (error || !data) go("/app/malzeme", why(error, "Kaydedilemedi, alanları kontrol et"));
  if (first > 0) await supabase.from("stock_moves").insert({ firm_id: firm.id, material_id: data.id, qty: first, note: "İlk sayım" });
  go("/app/malzeme", "Malzeme eklendi");
}
export async function addStock(f: FormData) {
  const { supabase, firm } = await ctx();
  const qty = n(f, "qty"), kind = s(f, "kind"), id = s(f, "material_id");
  if (!(kind === "sayim" ? qty >= 0 : qty > 0)) go("/app/malzeme", "Miktarı yaz");
  let move = kind === "fire" ? -qty : qty;
  if (kind === "sayim") {
    const { data } = await supabase.from("material_stock").select("stock").eq("material_id", id).maybeSingle();
    move = Math.round((qty - Number(data?.stock ?? 0)) * 100) / 100;
    if (!move) go("/app/malzeme", "Sayım kayıtla aynı, değişiklik yok");
  }
  const note = s(f, "note").slice(0, 80);
  const { error } = await supabase.from("stock_moves").insert({ firm_id: firm.id, material_id: id, qty: move, note: [{ alim: "Alım", fire: "Fire / kayıp", sayim: "Sayım" }[kind] ?? "Alım", note].filter(Boolean).join(": ") });
  go("/app/malzeme", error ? "Kaydedilemedi, miktarı kontrol et" : "Stok güncellendi");
}

// ---------- Cihazlar ----------
export async function saveDevice(f: FormData) {
  const { supabase, firm } = await ctx();
  const id = s(f, "id"), customer = s(f, "customer_id"), to = `/app/musteriler/${customer}`, last = s(f, "last_done"), every = Math.round(n(f, "every_months"));
  const row = { name: s(f, "name").slice(0, 100), serial: s(f, "serial").slice(0, 60) || null, address_id: s(f, "address_id"), every_months: every > 0 ? Math.min(60, every) : null, last_done: isDate(last) ? last : today() };
  if (row.name.length < 2) go(to, "Cihazın adını yaz");
  const { error } = id ? await supabase.from("devices").update({ ...row, active: on(f, "active") }).eq("id", id) : await supabase.from("devices").insert({ ...row, firm_id: firm.id, customer_id: customer });
  go(to, error ? "Cihaz kaydedilemedi, alanları kontrol et" : id ? "Cihaz güncellendi" : "Cihaz eklendi");
}

// ---------- Tahsilat ----------
export async function addPayment(f: FormData) {
  const { supabase, firm } = await ctx();
  const to = back(f, "/app/odemeler"), amount = n(f, "amount"), iade = s(f, "kind") === "iade";
  if (!(amount > 0)) go(to, "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    firm_id: firm.id, customer_id: s(f, "customer_id"), job_id: s(f, "job_id") || null, quote_id: s(f, "quote_id") || null, kind: iade ? "iade" : "odeme", amount, method: method(f) ?? "Nakit", date: isDate(s(f, "date")) ? s(f, "date") : today(),
  });
  go(to, error ? "Ödeme kaydedilemedi" : iade ? "İade kaydedildi" : "Ödeme kaydedildi");
}
export async function deletePayment(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("payments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/odemeler"), error ? "Silinemedi" : "Ödeme silindi");
}
/** Ekibin yerinde aldığı nakit ofise teslim edildi */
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
      name: s(f, "name") || firm.name, kind: kind in KINDS ? kind : firm.kind, phone: s(f, "phone"), office: s(f, "office").slice(0, 300), tax_info: s(f, "tax_info").slice(0, 100), about: s(f, "about").slice(0, 600), districts: s(f, "districts").split(/[,\n]/).map((x) => x.trim()).filter(Boolean).join(", ").slice(0, 600),
      booking_enabled: on(f, "booking"), auto_confirm: on(f, "auto_confirm"), work_start: a, work_end: b, work_days: days, travel_min: n(f, "travel_min"), notice_hours: n(f, "notice_hours"),
      ahead_days: n(f, "ahead_days"), cancel_hours: n(f, "cancel_hours"), quote_days: n(f, "quote_days"), warranty_months: n(f, "warranty_months"), vat: vatOf(f), quote_terms: s(f, "quote_terms").slice(0, 1000), payment_note: s(f, "payment_note").slice(0, 300),
    },
  });
  go("/app/ayarlar", error ? "Kaydedilemedi, sayıları kontrol et" : "Ayarlar kaydedildi");
}
