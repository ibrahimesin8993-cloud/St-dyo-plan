"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireVenue, access, priceAt, KINDS, SPORTS } from "@/lib/venue";
import { at, isDate, isTime, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(s(f, k).replace(",", ".") || 0);
const back = (f: FormData, fallback: string) => {
  const b = s(f, "back");
  return b.startsWith("/app") ? b : fallback;
};
function go(path: string, msg: string): never {
  revalidatePath("/app", "layout");
  redirect(path + (path.includes("?") ? "&" : "?") + "m=" + encodeURIComponent(msg));
}
const METHODS = ["Kart", "Nakit", "Havale"];
const method = (f: FormData) => (METHODS.includes(s(f, "method")) ? s(f, "method") : "Nakit");

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü */
async function ctx() {
  const c = await requireVenue();
  if (!access(c.venue).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}

// ---------- Müşteriler ----------
export async function addCustomer(f: FormData) {
  const { supabase, venue } = await ctx();
  const name = s(f, "name");
  if (name.length < 2) go(back(f, "/app/musteriler"), "Ad soyad gerekli");
  const { data, error } = await supabase.from("customers").insert({
    venue_id: venue.id, name, phone: s(f, "phone") || null, team: s(f, "team") || null, email: s(f, "email") || null,
    note: s(f, "note") || null, consent_at: f.get("consent") === "on" ? new Date().toISOString() : null,
  }).select("id").single();
  if (error || !data) go(back(f, "/app/musteriler"), "Müşteri eklenemedi");
  go(`/app/musteriler/${data.id}`, "Müşteri eklendi");
}

export async function updateCustomer(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const { data: old } = await supabase.from("customers").select("consent_at").eq("id", id).maybeSingle();
  const consent = f.get("consent") === "on";
  const { error } = await supabase.from("customers").update({
    name: s(f, "name"), phone: s(f, "phone") || null, team: s(f, "team") || null, email: s(f, "email") || null,
    note: s(f, "note") || null, consent_at: consent ? old?.consent_at ?? new Date().toISOString() : null,
  }).eq("id", id);
  go(`/app/musteriler/${id}`, error ? "Kaydedilemedi" : "Kaydedildi");
}

export async function deleteCustomer(f: FormData) {
  const { supabase, owner } = await ctx();
  const id = s(f, "id");
  if (!owner) go(`/app/musteriler/${id}`, "Müşteriyi kalıcı olarak yalnızca işletme sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(`/app/musteriler/${id}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("customers").delete().eq("id", id).select("id");
  go("/app/musteriler", error || !data?.length ? "Silinemedi" : "Müşteri ve tüm kayıtları kalıcı olarak silindi");
}

// ---------- Rezervasyonlar ----------
const busyMsg = "Bu sahada bu saatte başka bir rezervasyon var";

export async function addBooking(f: FormData) {
  const { supabase, venue } = await ctx();
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  const { data: field } = await supabase.from("fields").select("*").eq("id", s(f, "field_id")).maybeSingle();
  if (!field) go(fallback, "Saha seç");
  let customerId = s(f, "customer_id");
  const newName = s(f, "new_name");
  if (!customerId && newName) {
    const { data: c } = await supabase.from("customers").insert({
      venue_id: venue.id, name: newName, phone: s(f, "new_phone") || null, team: s(f, "new_team") || null,
      consent_at: f.get("consent") === "on" ? new Date().toISOString() : null,
    }).select("id").single();
    customerId = c?.id ?? "";
  }
  if (!customerId) go(fallback, "Müşteri seç ya da yeni müşteri adı yaz");
  const mins = n(f, "minutes") || field.slot_minutes;
  const start = new Date(at(date, time));
  const end = new Date(start.getTime() + mins * 60000);
  const { data: b, error } = await supabase.from("bookings").insert({
    venue_id: venue.id, field_id: field.id, customer_id: customerId,
    starts_at: start.toISOString(), ends_at: end.toISOString(),
    price: s(f, "price") !== "" ? n(f, "price") : priceAt(field, Number(time.slice(0, 2))),
    deposit: n(f, "deposit"), status: "planli", note: s(f, "note") || null,
  }).select("id").single();
  if (error || !b) go(fallback, error?.code === "23P01" ? busyMsg : "Rezervasyon eklenemedi");
  // Kapora o an alındıysa ödeme olarak kaydet
  if (f.get("deposit_paid") === "on" && n(f, "deposit") > 0) {
    await supabase.from("payments").insert({
      venue_id: venue.id, customer_id: customerId, booking_id: b.id, kind: "kapora", amount: n(f, "deposit"), method: method(f),
    });
  }
  go(fallback, "Rezervasyon eklendi");
}

const STATUS_MSG: Record<string, string> = {
  planli: "Rezervasyon onaylandı", geldi: "Geldi olarak işaretlendi", gelmedi: "Gelmedi olarak işaretlendi (kapora yanar)", iptal: "Rezervasyon iptal edildi",
};
export async function setStatus(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "status");
  if (!STATUS_MSG[st]) go(back(f, "/app"), "Geçersiz durum");
  const { error } = await supabase.from("bookings").update({ status: st }).eq("id", s(f, "id"));
  go(back(f, "/app"), error ? (error.code === "23P01" ? busyMsg : "Güncellenemedi") : STATUS_MSG[st]);
}

/** Online talep: kapora alındı → ödeme kaydı + rezervasyon onayı */
export async function confirmDeposit(f: FormData) {
  const { supabase, venue } = await ctx();
  const fallback = back(f, "/app");
  const { data: b } = await supabase.from("bookings").select("id,customer_id,deposit,status").eq("id", s(f, "id")).maybeSingle();
  if (!b) go(fallback, "Rezervasyon bulunamadı");
  const amount = s(f, "amount") !== "" ? n(f, "amount") : Number(b.deposit);
  if (amount > 0) {
    const { error } = await supabase.from("payments").insert({
      venue_id: venue.id, customer_id: b.customer_id, booking_id: b.id, kind: "kapora", amount, method: method(f),
    });
    if (error) go(fallback, "Kapora kaydedilemedi");
  }
  if (b.status === "talep") {
    const { error } = await supabase.from("bookings").update({ status: "planli" }).eq("id", b.id);
    if (error) go(fallback, error.code === "23P01" ? busyMsg : "Onaylanamadı");
  }
  go(fallback, amount > 0 ? "Kapora alındı, rezervasyon kesinleşti" : "Rezervasyon onaylandı");
}

export async function moveBooking(f: FormData) {
  const { supabase } = await ctx();
  const date = s(f, "date"), time = s(f, "time");
  const fallback = back(f, "/app/takvim");
  if (!isDate(date) || !isTime(time)) go(fallback, "Tarih ve saat seç");
  const { data: b } = await supabase.from("bookings").select("starts_at,ends_at").eq("id", s(f, "id")).single();
  if (!b) go(fallback, "Rezervasyon bulunamadı");
  const len = new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime();
  const start = new Date(at(date, time));
  const { error } = await supabase.from("bookings").update({
    field_id: s(f, "field_id"), starts_at: start.toISOString(), ends_at: new Date(start.getTime() + len).toISOString(),
    price: n(f, "price"), deposit: n(f, "deposit"),
  }).eq("id", s(f, "id"));
  go(fallback, error ? (error.code === "23P01" ? busyMsg : "Güncellenemedi") : "Rezervasyon güncellendi");
}

export async function deleteBooking(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("bookings").delete().eq("id", s(f, "id"));
  go(back(f, "/app/takvim"), "Rezervasyon silindi");
}

// ---------- Abonmanlar ----------
const WEEKS = 8;

export async function addSubscription(f: FormData) {
  const { supabase, venue } = await ctx();
  const fallback = "/app/abonmanlar";
  const time = s(f, "time");
  const wd = n(f, "weekday");
  if (!isTime(time) || !(wd >= 0 && wd <= 6)) go(fallback, "Gün ve saat seç");
  const { data: field } = await supabase.from("fields").select("*").eq("id", s(f, "field_id")).maybeSingle();
  if (!field) go(fallback, "Saha seç");
  let customerId = s(f, "customer_id");
  if (!customerId && s(f, "new_name")) {
    const { data: c } = await supabase.from("customers").insert({
      venue_id: venue.id, name: s(f, "new_name"), phone: s(f, "new_phone") || null, team: s(f, "new_team") || null,
      consent_at: f.get("consent") === "on" ? new Date().toISOString() : null,
    }).select("id").single();
    customerId = c?.id ?? "";
  }
  if (!customerId) go(fallback, "Takım / müşteri seç ya da yeni ad yaz");
  const { data: sub, error } = await supabase.from("subscriptions").insert({
    venue_id: venue.id, customer_id: customerId, field_id: field.id, weekday: wd, start_time: time,
    minutes: n(f, "minutes") || field.slot_minutes,
    price: s(f, "price") !== "" ? n(f, "price") : priceAt(field, Number(time.slice(0, 2))),
    starts_on: isDate(s(f, "starts_on")) ? s(f, "starts_on") : today(),
    until: isDate(s(f, "until")) ? s(f, "until") : null,
  }).select("id").single();
  if (error || !sub) go(fallback, "Abonman eklenemedi, alanları kontrol et");
  const { data: r } = await supabase.rpc("fill_subscription", { p_sub: sub.id, p_weeks: WEEKS });
  go(fallback, fillMsg(r as Fill | null));
}

type Fill = { made: number; skipped: string[] };
function fillMsg(r: Fill | null) {
  if (!r) return "Abonman kaydedildi ama takvime işlenemedi";
  const sk = r.skipped?.length ? ` · ${r.skipped.length} hafta dolu olduğu için atlandı (${r.skipped.map((d) => d.slice(8, 10) + "." + d.slice(5, 7)).join(", ")})` : "";
  return `${r.made} haftalık rezervasyon takvime işlendi${sk}`;
}

export async function extendSubscription(f: FormData) {
  const { supabase } = await ctx();
  const { data: r, error } = await supabase.rpc("fill_subscription", { p_sub: s(f, "id"), p_weeks: WEEKS });
  go("/app/abonmanlar", error ? "Uzatılamadı" : fillMsg(r as Fill));
}

export async function stopSubscription(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  await supabase.from("subscriptions").update({ active: false, until: today() }).eq("id", id);
  const { data } = await supabase.from("bookings").update({ status: "iptal" })
    .eq("subscription_id", id).in("status", ["planli", "talep"]).gt("starts_at", new Date().toISOString()).select("id");
  go("/app/abonmanlar", `Abonman bitirildi, ${data?.length ?? 0} ileri tarihli rezervasyon iptal edildi`);
}

// ---------- Sahalar ----------
const fieldRow = (f: FormData) => ({
  name: s(f, "name"),
  sport: s(f, "sport") in SPORTS ? s(f, "sport") : "futbol",
  slot_minutes: [60, 90, 120].includes(n(f, "slot_minutes")) ? n(f, "slot_minutes") : 60,
  price: n(f, "price"),
  peak_price: s(f, "peak_price") === "" ? null : n(f, "peak_price"),
  peak_from: Math.min(23, Math.max(0, n(f, "peak_from") || 18)),
});

export async function addField(f: FormData) {
  const { supabase, venue } = await ctx();
  const { error } = await supabase.from("fields").insert({ ...fieldRow(f), venue_id: venue.id, online: f.get("online") === "on", sort: n(f, "sort") });
  go("/app/sahalar", error ? "Saha eklenemedi, alanları kontrol et" : "Saha eklendi");
}

export async function updateField(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("fields").update(fieldRow(f)).eq("id", s(f, "id"));
  go("/app/sahalar", error ? "Kaydedilemedi" : "Saha güncellendi");
}

export async function toggleField(f: FormData) {
  const { supabase } = await ctx();
  const field = s(f, "field") === "online" ? "online" : "active";
  await supabase.from("fields").update({ [field]: s(f, "value") === "1" }).eq("id", s(f, "id"));
  go("/app/sahalar", "Saha güncellendi");
}

// ---------- Ödemeler ----------
export async function addPayment(f: FormData) {
  const { supabase, venue } = await ctx();
  const amount = n(f, "amount");
  if (!(amount > 0)) go(back(f, "/app/odemeler"), "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    venue_id: venue.id, customer_id: s(f, "customer_id"), booking_id: s(f, "booking_id") || null,
    kind: s(f, "kind") === "kapora" ? "kapora" : "ucret", amount, method: method(f),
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
  const { supabase, venue, owner } = await requireVenue();
  if (!owner) go("/app/ayarlar", "Ayarları yalnızca işletme sahibi değiştirebilir");
  const days = f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
  const from = n(f, "open_from"), to = n(f, "open_to");
  if (!(from >= 0 && from <= 23 && to >= 1 && to <= 24 && to > from)) go("/app/ayarlar", "Açılış ve kapanış saatlerini kontrol et");
  const kind = s(f, "kind");
  const { error } = await supabase.rpc("update_venue", {
    p_id: venue.id, p_name: s(f, "name") || venue.name, p_kind: kind in KINDS ? kind : venue.kind,
    p_days: days, p_from: from, p_to: to, p_booking: f.get("booking") === "on",
    p_deposit: Math.max(0, n(f, "deposit")), p_deposit_note: s(f, "deposit_note").slice(0, 300),
  });
  go("/app/ayarlar", error ? "Kaydedilemedi" : "Ayarlar kaydedildi");
}

