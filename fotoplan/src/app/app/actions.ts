"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireStudio, access, type Package } from "@/lib/studio";
import { KINDS, STAGES, addDays, at, fdate, isDate, isTime, localDate, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(s(f, k).replace(",", ".") || 0);
const on = (f: FormData, k: string) => f.get(k) === "on";
const int = (f: FormData, k: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n(f, k)) || min));
const money = (f: FormData, k: string) => Math.max(0, n(f, k) || 0);
const lines = (f: FormData, k: string, max: number) => s(f, k).split("\n").map((x) => x.trim().slice(0, 120)).filter(Boolean).slice(0, max);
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
  if (e?.code === "23P01") return "Seçtiğin kişi ya da salon bu saatte dolu (ara payı dahil).";
  if (e?.message?.includes("IZINLI")) return "Seçtiğin kişi ya da stüdyo o gün izinli.";
  if (e?.message?.includes("ERKEN")) return "Çekim günü gelmeden “çekildi” denemez.";
  if (e?.message?.includes("TESLIMDE")) return "Teslim süreci başlamış. Önce aşamayı “Ayıklanacak”a geri al.";
  if (e?.message?.includes("GALERI")) return "Müşterinin seçim yapması için önce galeri bağlantısını ve seçim sayısını yaz.";
  if (e?.code === "23505" && e.message?.includes("phone")) return "Bu telefon başka bir müşteride kayıtlı";
  if (e?.code === "23505") return "Bu ad zaten kayıtlı";
  return fallback;
}
const isBusy = (e: Err) => e?.code === "23P01" || !!e?.message?.includes("IZINLI");
const METHODS = ["Kart", "Nakit", "Havale"];

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü (veritabanı RLS ile de engeller) */
async function ctx() {
  const c = await requireStudio();
  if (!access(c.studio).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}

// ---------- Müşteriler ----------
const customerRow = (f: FormData) => ({ name: s(f, "name"), partner: s(f, "partner") || null, phone: s(f, "phone") || null, email: s(f, "email") || null, note: s(f, "note") || null });

export async function addCustomer(f: FormData) {
  const { supabase, studio } = await ctx();
  if (s(f, "name").length < 2) go("/app/musteriler", "Ad soyad gerekli");
  const { data, error } = await supabase.from("customers").insert({ ...customerRow(f), studio_id: studio.id, consent_at: on(f, "consent") ? new Date().toISOString() : null }).select("id").single();
  if (error || !data) go("/app/musteriler", why(error, "Müşteri eklenemedi"));
  go(`/app/musteriler/${data.id}`, "Müşteri eklendi");
}
export async function updateCustomer(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const { data: old } = await supabase.from("customers").select("consent_at").eq("id", id).maybeSingle();
  const { error } = await supabase.from("customers").update({ ...customerRow(f), consent_at: on(f, "consent") ? old?.consent_at ?? new Date().toISOString() : null }).eq("id", id);
  go(`/app/musteriler/${id}`, error ? why(error, "Kaydedilemedi, alanları kontrol et") : "Kaydedildi");
}
export async function deleteCustomer(f: FormData) {
  const { supabase, owner } = await requireStudio(); // KVKK silme talebi deneme bitse de yerine getirilebilir
  const id = s(f, "id");
  if (!owner) go(`/app/musteriler/${id}`, "Müşteriyi kalıcı olarak yalnızca stüdyo sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(`/app/musteriler/${id}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("customers").delete().eq("id", id).select("id");
  go("/app/musteriler", error || !data?.length ? "Silinemedi" : "Müşteri ve tüm kayıtları kalıcı olarak silindi. Galeri dosyalarını kendi hesabından ayrıca sil.");
}

// ---------- Çekimler ----------
const crewIds = (f: FormData) => f.getAll("crew").map(String).filter(Boolean);

/** Yeni çekim. Seçilen ekip doluysa çekim kaybolmaz, ekipsiz kaydedilir. */
export async function addShoot(f: FormData) {
  const { supabase, studio } = await ctx();
  const day = s(f, "day"), time = s(f, "time"), hold = s(f, "hold"), fail = `/app/yeni?gun=${isDate(day) ? day : today()}${s(f, "customer_id") ? `&c=${s(f, "customer_id")}` : ""}`;
  if (!isDate(day) || !isTime(time)) go(fail, "Gün ve saati kontrol et");
  if (hold && (!isDate(hold) || hold < today() || hold > day)) go(fail, "Kapora için son gün bugünle çekim günü arasında olmalı");
  const { data: pk } = await supabase.from("packages").select("*").eq("id", s(f, "package_id") || randomUUID()).maybeSingle();
  const k = pk as Package | null, title = s(f, "title").slice(0, 100) || k?.name;
  if (!title) go(fail, "Paketi seç ya da çekimin adını yaz");
  await supabase.rpc("expire_holds", { p_studio: studio.id }); // süresi geçen opsiyon yeni kaydı engellemesin
  // müşteri: listeden seçilen, telefonu aynı olan ya da yeni kayıt
  const name = s(f, "name"), phone = s(f, "phone"), key = phone.replace(/\D/g, "").slice(-10);
  let customer = s(f, "customer_id") || null, fresh = false;
  if (!customer && key.length === 10) customer = (await supabase.from("customers").select("id").eq("phone_key", key).maybeSingle()).data?.id ?? null;
  if (!customer) {
    if (name.length < 2) go(fail, "Müşterinin adını yaz");
    const { data, error } = await supabase.from("customers").insert({ studio_id: studio.id, name: name.slice(0, 100), partner: s(f, "partner").slice(0, 100) || null, phone: phone || null, consent_at: on(f, "consent") ? new Date().toISOString() : null }).select("id").single();
    if (error || !data) go(fail, why(error, "Müşteri kaydedilemedi, adı ve telefonu kontrol et"));
    customer = data.id as string; fresh = true;
  }
  const { data, error } = await supabase.from("shoots").insert({
    studio_id: studio.id, customer_id: customer, package_id: k?.id ?? null, title, starts_at: at(day, time), minutes: Math.min(1440, Math.max(15, Math.round(n(f, "hours") * 60) || 60)), place: s(f, "place").slice(0, 300) || null,
    needs_room: k?.needs_room ?? on(f, "needs_room"), people: int(f, "people", 1, 10), status: hold ? "talep" : "planli", hold_until: hold ? at(addDays(hold, 1), "00:00") : null, price: money(f, "price"), deposit: money(f, "deposit"), cost: k?.cost ?? 0,
    includes: k?.includes ?? [], checklist: k?.checklist ?? [], note: s(f, "note").slice(0, 1000) || null, delivery_days: k?.delivery_days ?? 30, has_print: k?.has_print ?? false, select_limit: k?.select_limit ?? 0, extra_price: studio.extra_photo_price,
  }).select("id").single();
  if (error || !data) {
    if (fresh) await supabase.from("customers").delete().eq("id", customer); // yarım kalan kayıt bırakma
    go(fail, why(error, "Çekim eklenemedi, alanları kontrol et"));
  }
  const id = data!.id as string, ids = crewIds(f);
  const { error: e2 } = ids.length ? await supabase.rpc("save_crew", { p_shoot: id, p_ids: ids }) : { error: null };
  go(`/app/cekim/${id}`, `${hold ? "Gün tutuldu, kapora bekleniyor." : "Çekim eklendi."}${e2 ? ` Dikkat: ${why(e2, "ekip yazılamadı.")} Çekim ekipsiz kaydedildi.` : ""}`);
}

export async function updateShoot(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), here = `/app/cekim/${id}`, day = s(f, "day"), time = s(f, "time"), hold = s(f, "hold");
  if (!isDate(day) || !isTime(time)) go(here, "Gün ve saati kontrol et");
  const { error } = await supabase.from("shoots").update({
    starts_at: at(day, time), minutes: Math.min(1440, Math.max(15, Math.round(n(f, "hours") * 60) || 60)), title: s(f, "title").slice(0, 100) || "Çekim", place: s(f, "place").slice(0, 300) || null, people: int(f, "people", 1, 10), needs_room: on(f, "needs_room"),
    note: s(f, "note").slice(0, 1000) || null, ...(isDate(hold) ? { hold_until: at(addDays(hold, 1), "00:00") } : {}),
  }).eq("id", id);
  go(here, error ? `${why(error, "Kaydedilemedi, alanları kontrol et")}${isBusy(error) ? " Önce ekibi değiştir." : ""}` : "Çekim güncellendi");
}

export async function saveCrew(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), { error } = await supabase.rpc("save_crew", { p_shoot: id, p_ids: crewIds(f) });
  go(back(f, `/app/cekim/${id}`), error ? why(error, "Ekip kaydedilemedi") : "Ekip kaydedildi");
}

const STATUS_MSG: Record<string, string> = { planli: "Çekim kesinleşti", cekildi: "Çekildi olarak işaretlendi. Teslim panosuna düştü.", iptal: "Çekim iptal edildi, gün boşaldı" };
export async function setStatus(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "status"), to = back(f, "/app");
  if (!STATUS_MSG[st]) go(to, "Geçersiz durum");
  const { error } = await supabase.from("shoots").update({ status: st, ...(st === "iptal" ? { cancelled_by: "studyo" } : {}) }).eq("id", s(f, "id"));
  go(to, error ? why(error, "Güncellenemedi") : STATUS_MSG[st]);
}

export async function toggleDone(id: string, done: number[]) {
  const { supabase } = await ctx();
  const { data } = await supabase.from("shoots").update({ done: [...new Set(done)].sort((a, b) => a - b) }).eq("id", id).select("id");
  return !!data?.length;
}
export async function deleteShoot(f: FormData) {
  const { supabase } = await ctx();
  const { data: x } = await supabase.from("shoots").select("starts_at").eq("id", s(f, "id")).maybeSingle();
  const { error } = await supabase.from("shoots").delete().eq("id", s(f, "id"));
  go(x ? `/app/takvim?ay=${localDate(x.starts_at).slice(0, 7)}` : "/app/takvim", error ? "Silinemedi" : "Çekim silindi");
}

// ---------- Tutar ----------
export async function savePrice(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), here = `/app/cekim/${id}`;
  const { error } = await supabase.from("shoots").update({ price: money(f, "price"), discount: money(f, "discount"), deposit: money(f, "deposit"), cost: money(f, "cost"), includes: lines(f, "includes", 20) }).eq("id", id);
  go(here, error ? "Kaydedilemedi, tutarları kontrol et" : "Tutar güncellendi");
}
export async function addItem(f: FormData) {
  const { supabase, studio } = await ctx();
  const id = s(f, "id"), here = `/app/cekim/${id}`, name = s(f, "name").slice(0, 120), qty = n(f, "qty") || 1;
  if (!name || !(qty > 0)) go(here, "Ekin adını ve adedini yaz");
  const { error } = await supabase.from("shoot_items").insert({ studio_id: studio.id, shoot_id: id, name, qty, price: money(f, "price"), cost: money(f, "cost") });
  go(here, error ? "Eklenemedi, alanları kontrol et" : "Ek hizmet yazıldı");
}
export async function deleteItem(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("shoot_items").delete().eq("id", s(f, "item"));
  go(`/app/cekim/${s(f, "id")}`, error ? "Silinemedi" : "Ek hizmet silindi");
}

// ---------- Teslim ----------
const link = (v: string) => (!v ? null : /^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : `https://${v}`);
export async function saveDelivery(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), here = `/app/cekim/${id}`;
  const { error } = await supabase.from("shoots").update({
    gallery_url: link(s(f, "gallery_url")), delivery_url: link(s(f, "delivery_url")), select_limit: Math.min(1000, Math.round(money(f, "select_limit"))), extra_price: money(f, "extra_price"), delivery_days: Math.min(365, Math.round(money(f, "delivery_days"))), has_print: on(f, "has_print"),
  }).eq("id", id);
  go(here, error ? why(error, "Kaydedilemedi. Bağlantıda boşluk olmadığından emin ol.") : "Teslim bilgisi kaydedildi");
}
export async function setStage(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "stage"), id = s(f, "id"), to = back(f, `/app/cekim/${id}`);
  if (!(st in STAGES)) go(to, "Geçersiz aşama");
  const { data, error } = await supabase.from("shoots").update({ stage: st }).eq("id", id).eq("status", "cekildi").select("id");
  go(to, error || !data?.length ? why(error, "Aşama değiştirilemedi") : st === "secim" ? "Seçim açıldı. Şimdi bağlantıyı müşteriye gönder." : `Aşama: ${STAGES[st].name}`);
}

// ---------- Ekip ve salonlar ----------
const OWNER_ONLY = "Bunu yalnızca stüdyo sahibi değiştirebilir";
export async function saveResource(f: FormData) {
  const { supabase, studio, owner } = await ctx();
  if (!owner) go("/app/ekip", OWNER_ONLY);
  const id = s(f, "id"), row = { name: s(f, "name").slice(0, 60), job: s(f, "job").slice(0, 40) || null, phone: s(f, "phone").slice(0, 30) || null, fee: money(f, "fee"), online: on(f, "online") };
  if (!row.name) go("/app/ekip", "Adı yaz");
  const active = !id || on(f, "active");
  const { error } = id ? await supabase.from("resources").update({ ...row, active }).eq("id", id) : await supabase.from("resources").insert({ ...row, studio_id: studio.id, kind: s(f, "kind") === "salon" ? "salon" : "kisi", sort: Math.round(n(f, "sort")) });
  if (error) go("/app/ekip", why(error, "Kaydedilemedi, alanları kontrol et"));
  if (!active) {
    const { data } = await supabase.from("shoot_crew").delete().eq("resource_id", id).eq("busy", true).gt("starts_at", new Date().toISOString()).select("shoot_id");
    go("/app/ekip", `Kapatıldı.${data?.length ? ` ${data.length} çekimin ekibi eksildi, Panel'den tamamla.` : ""}`);
  }
  go("/app/ekip", id ? "Kaydedildi" : "Eklendi");
}
/** Bağlantı yanlış kişinin eline geçtiyse ya da biri işten ayrıldıysa yenilenir */
export async function renewLink(f: FormData) {
  const { supabase, owner } = await ctx();
  if (!owner) go("/app/ekip", OWNER_ONLY);
  const { error } = await supabase.from("resources").update({ token: randomUUID() }).eq("id", s(f, "id"));
  go("/app/ekip", error ? "Yenilenemedi" : "Bağlantı yenilendi, eskisi artık açılmaz. Yenisini gönder.");
}
export async function addLeave(f: FormData) {
  const { supabase, studio } = await ctx();
  const a = s(f, "starts"), b = s(f, "ends") || a, who = s(f, "resource_id") || null;
  if (!isDate(a) || !isDate(b) || b < a) go("/app/ekip", "İzin tarihlerini kontrol et");
  const { error } = await supabase.from("leaves").insert({ studio_id: studio.id, resource_id: who, starts: a, ends: b, note: s(f, "note").slice(0, 100) || null });
  if (error) go("/app/ekip", "Eklenemedi, tarihleri kontrol et");
  let q = supabase.from("shoot_crew").delete().eq("busy", true).gte("starts_at", at(a, "00:00")).lt("starts_at", at(addDays(b, 1), "00:00"));
  if (who) q = q.eq("resource_id", who);
  const { data } = await q.select("shoot_id"), hit = new Set((data ?? []).map((x) => x.shoot_id)).size;
  go("/app/ekip", `İzin eklendi: ${fdate(a)}${b > a ? ` – ${fdate(b)}` : ""}.${hit ? ` ${hit} çekimin ekibi eksildi, Panel'den tamamla.` : ""}`);
}
export async function deleteLeave(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("leaves").delete().eq("id", s(f, "id"));
  go("/app/ekip", error ? "Silinemedi" : "İzin silindi");
}
export async function saveFee(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const { error } = await supabase.from("shoot_crew").update({ fee: money(f, "fee") }).eq("shoot_id", id).eq("resource_id", s(f, "resource_id"));
  go(`/app/cekim/${id}`, error ? "Ücret kaydedilemedi" : "Ücret kaydedildi");
}
/** Çekilen işlerin birikmiş ekip ücreti ödendi */
export async function payFees(f: FormData) {
  const { supabase } = await ctx();
  const { data, error } = await supabase.from("shoot_crew").update({ fee_paid_at: new Date().toISOString() }).eq("resource_id", s(f, "resource_id")).in("shoot_id", s(f, "shoots").split(",").filter(Boolean)).is("fee_paid_at", null).select("shoot_id");
  go("/app/ekip", error || !data?.length ? "Ödenecek ücret yok" : `Ödendi olarak işaretlendi (${data.length} çekim)`);
}

// ---------- Paketler ----------
export async function savePackage(f: FormData) {
  const { supabase, studio, owner } = await ctx();
  if (!owner) go("/app/paketler", OWNER_ONLY);
  const id = s(f, "id"), select = Math.min(1000, Math.round(money(f, "select_limit")));
  const row = {
    name: s(f, "name").slice(0, 80), price: money(f, "price"), deposit: money(f, "deposit"), cost: money(f, "cost"), minutes: Math.min(1440, Math.max(15, Math.round(n(f, "hours") * 60) || 60)), people: int(f, "people", 1, 10), needs_room: on(f, "needs_room"),
    includes: lines(f, "includes", 20), checklist: lines(f, "checklist", 40), select_limit: select, has_print: on(f, "has_print"), delivery_days: Math.min(365, Math.round(money(f, "delivery_days"))), info: s(f, "info").slice(0, 200) || null, online: on(f, "online"),
  };
  if (row.name.length < 2) go("/app/paketler", "Paketin adını yaz");
  if (row.deposit > row.price) go("/app/paketler", "Kapora paket fiyatından fazla olamaz");
  const { error } = id ? await supabase.from("packages").update({ ...row, active: on(f, "active") }).eq("id", id) : await supabase.from("packages").insert({ ...row, studio_id: studio.id, sort: Math.round(n(f, "sort")) });
  go("/app/paketler", error ? why(error, "Kaydedilemedi, alanları kontrol et") : id ? "Paket güncellendi. Yazılmış çekimlerin fiyatı değişmez." : "Paket eklendi");
}

// ---------- Tahsilat ----------
/** Kapora bekleyen çekimde istenen kapora tamamlanınca gün kendiliğinden kesinleşir */
export async function addPayment(f: FormData) {
  const { supabase, studio } = await ctx();
  const to = back(f, "/app/odemeler"), amount = n(f, "amount"), kind = ["kapora", "iade"].includes(s(f, "kind")) ? s(f, "kind") : "odeme", shoot = s(f, "shoot_id") || null;
  if (!(amount > 0)) go(to, "Tutar girmelisin");
  let customer = s(f, "customer_id");
  const { data: x } = shoot ? await supabase.from("shoots").select("customer_id,status,deposit").eq("id", shoot).maybeSingle() : { data: null };
  if (x) customer = x.customer_id;
  const { error } = await supabase.from("payments").insert({ studio_id: studio.id, customer_id: customer, shoot_id: shoot, kind, amount, method: METHODS.includes(s(f, "method")) ? s(f, "method") : "Havale", date: isDate(s(f, "date")) ? s(f, "date") : today() });
  if (error) go(to, "Ödeme kaydedilemedi");
  if (x?.status === "talep" && kind !== "iade") {
    const { data: t } = await supabase.from("shoot_totals").select("paid").eq("shoot_id", shoot!).maybeSingle();
    if (Number(t?.paid ?? 0) >= Number(x.deposit)) {
      const { error: e } = await supabase.from("shoots").update({ status: "planli" }).eq("id", shoot!);
      go(to, e ? why(e, "Kapora kaydedildi ama çekim kesinleşmedi") : "Kapora kaydedildi, çekim kesinleşti");
    }
    go(to, "Ödeme kaydedildi. İstenen kapora henüz tamamlanmadı.");
  }
  go(to, kind === "iade" ? "İade kaydedildi" : "Ödeme kaydedildi");
}
export async function deletePayment(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("payments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/odemeler"), error ? "Silinemedi" : "Ödeme silindi");
}

// ---------- Ayarlar ----------
export async function updateSettings(f: FormData) {
  const { supabase, studio, owner } = await ctx();
  if (!owner) go("/app/ayarlar", OWNER_ONLY);
  const kind = s(f, "kind"), a = s(f, "work_start"), b = s(f, "work_end");
  if (!isTime(a) || !isTime(b) || b <= a) go("/app/ayarlar", "Çalışma saatlerini kontrol et");
  const { error } = await supabase.rpc("update_studio", {
    p_id: studio.id,
    p: {
      name: s(f, "name") || studio.name, kind: kind in KINDS ? kind : studio.kind, phone: s(f, "phone"), about: s(f, "about").slice(0, 600), address: s(f, "address").slice(0, 300), booking_enabled: on(f, "booking"), work_start: a, work_end: b, work_days: f.getAll("work_day").map(Number),
      gap_min: n(f, "gap_min"), notice_hours: n(f, "notice_hours"), ahead_days: n(f, "ahead_days"), hold_hours: n(f, "hold_hours"), extra_photo_price: money(f, "extra_photo_price"), terms: s(f, "terms").slice(0, 4000), payment_note: s(f, "payment_note").slice(0, 300),
    },
  });
  go("/app/ayarlar", error ? "Kaydedilemedi, sayıları kontrol et" : "Ayarlar kaydedildi");
}
