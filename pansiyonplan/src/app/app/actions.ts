"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireInn, access } from "@/lib/inn";
import { DOC, KINDS, SOURCE, fdate, isDate, isTime, nights, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(s(f, k).replace(",", ".") || 0);
/** Boş bırakılan sayı alanı null olur */
const nn = (f: FormData, k: string) => (s(f, k) === "" ? null : n(f, k));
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
  if (e?.code === "23P01") return e.message?.includes("season") ? "Bu tarihler başka bir sezonla çakışıyor" : "Seçilen oda bu tarihlerde dolu. Başka oda ya da tarih seç.";
  if (e?.message?.includes("TCKN_HATALI")) return "T.C. kimlik numarası hatalı, rakamları kontrol et";
  if (e?.code === "23505" && e.message?.includes("phone")) return "Bu telefon başka bir misafirde kayıtlı";
  if (e?.code === "23505") return "Bu ad zaten kayıtlı";
  return fallback;
}
const METHODS = ["Kart", "Nakit", "Havale"];
const method = (f: FormData) => (METHODS.includes(s(f, "method")) ? s(f, "method") : null);

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü (veritabanı RLS ile de engeller) */
async function ctx() {
  const c = await requireInn();
  if (!access(c.inn).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}

// ---------- Misafirler ----------
const customerRow = (f: FormData) => ({
  name: s(f, "name"), phone: s(f, "phone") || null, company: s(f, "company") || null, email: s(f, "email") || null, note: s(f, "note") || null,
});

export async function addCustomer(f: FormData) {
  const { supabase, inn } = await ctx();
  if (s(f, "name").length < 2) go("/app/misafirler", "Ad soyad gerekli");
  const { data, error } = await supabase.from("customers").insert({
    ...customerRow(f), inn_id: inn.id, consent_at: on(f, "consent") ? new Date().toISOString() : null,
  }).select("id").single();
  if (error || !data) go("/app/misafirler", why(error, "Misafir eklenemedi"));
  go(`/app/misafirler/${data.id}`, "Misafir eklendi");
}

export async function updateCustomer(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const { data: old } = await supabase.from("customers").select("consent_at").eq("id", id).maybeSingle();
  const { error } = await supabase.from("customers").update({
    ...customerRow(f), consent_at: on(f, "consent") ? old?.consent_at ?? new Date().toISOString() : null,
  }).eq("id", id);
  go(`/app/misafirler/${id}`, error ? why(error, "Kaydedilemedi, alanları kontrol et") : "Kaydedildi");
}

export async function deleteCustomer(f: FormData) {
  const { supabase, owner } = await requireInn(); // KVKK silme talebi deneme bitse de yerine getirilebilir
  const id = s(f, "id");
  if (!owner) go(`/app/misafirler/${id}`, "Misafiri kalıcı olarak yalnızca işletme sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(`/app/misafirler/${id}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("customers").delete().eq("id", id).select("id");
  go("/app/misafirler", error || !data?.length ? "Silinemedi" : "Misafir ve tüm kayıtları kalıcı olarak silindi");
}

// ---------- Rezervasyonlar ----------
type Db = Awaited<ReturnType<typeof ctx>>["supabase"];
/** Seçilen odaların yatak sayısı yetmiyorsa uyarı metni */
async function bedWarning(supabase: Db, ids: string[], total: number) {
  const { data } = await supabase.from("rooms").select("capacity").in("id", ids);
  const beds = (data ?? []).reduce((a, r) => a + r.capacity, 0);
  return beds < total ? ` Dikkat: seçilen odalar ${beds} kişilik, misafir sayısı ${total}.` : "";
}
const dates = (f: FormData) => {
  const a = s(f, "in"), b = s(f, "out");
  return isDate(a) && isDate(b) && a < b && nights(a, b) <= 365 ? { a, b } : null;
};

export async function addReservation(f: FormData) {
  const { supabase, inn } = await ctx();
  const d = dates(f), rooms = f.getAll("room").map(String);
  const fail = d ? `/app/yeni?in=${d.a}&out=${d.b}&y=${s(f, "adults")}&k=${s(f, "children")}${s(f, "customer_id") ? `&c=${s(f, "customer_id")}` : ""}` : "/app/yeni";
  if (!d) go(fail, "Giriş ve çıkış tarihini kontrol et");
  if (!rooms.length) go(fail, "En az bir oda seç");
  const adults = Math.round(n(f, "adults")), children = Math.max(0, Math.round(n(f, "children")));
  if (!(adults >= 1)) go(fail, "Yetişkin sayısını yaz");
  const name = s(f, "name"), phone = s(f, "phone"), key = phone.replace(/\D/g, "").slice(-10);
  // Önce listeden seçilen, sonra telefonu aynı olan misafir; yoksa yeni kayıt
  let customer = s(f, "customer_id") || null, fresh = false;
  if (!customer && key.length === 10) {
    const { data } = await supabase.from("customers").select("id").eq("phone_key", key).maybeSingle();
    customer = data?.id ?? null;
  }
  if (!customer) {
    if (name.length < 2) go(fail, "Misafirin adını yaz");
    const { data, error } = await supabase.from("customers").insert({
      inn_id: inn.id, name, phone: phone || null, consent_at: on(f, "consent") ? new Date().toISOString() : null,
    }).select("id").single();
    if (error || !data) go(fail, why(error, "Misafir kaydedilemedi, adı ve telefonu kontrol et"));
    customer = data.id; fresh = true;
  }
  const deposit = Math.max(0, n(f, "deposit")), paid = on(f, "deposit_paid"), wait = deposit > 0 && !paid && on(f, "hold");
  const { data: id, error } = await supabase.rpc("save_reservation", {
    p_id: null, p_inn: inn.id, p_customer: customer, p_in: d.a, p_out: d.b, p_adults: adults, p_children: children, p_rooms: rooms,
    p_price: Math.max(0, n(f, "price")), p_deposit: deposit, p_arrival: s(f, "arrival").slice(0, 60), p_note: s(f, "note").slice(0, 300),
    p_status: wait ? "talep" : "onayli", p_source: s(f, "source") in SOURCE ? s(f, "source") : "telefon",
  });
  if (error || !id) {
    if (fresh) await supabase.from("customers").delete().eq("id", customer!); // yarım kalan kayıt bırakma
    go(fail, why(error, "Rezervasyon eklenemedi, alanları kontrol et"));
  }
  if (wait) await supabase.from("reservations").update({ hold_until: new Date(Date.now() + inn.hold_hours * 3600_000).toISOString() }).eq("id", id);
  let msg = wait ? `Oda ${inn.hold_hours} saat tutuldu; kapora gelince onayla.` : "Rezervasyon eklendi.";
  if (paid && deposit > 0) {
    const { error: e2 } = await supabase.from("payments").insert({ inn_id: inn.id, customer_id: customer, reservation_id: id, kind: "kapora", amount: deposit, method: method(f) ?? "Havale", date: today() });
    if (e2) msg += " Kapora kaydedilemedi, elle ekle.";
  }
  go(`/app/rezervasyon/${id}`, msg + (await bedWarning(supabase, rooms, adults + children)));
}

export async function editReservation(f: FormData) {
  const { supabase, inn } = await ctx();
  const id = s(f, "id"), here = `/app/rezervasyon/${id}`, d = dates(f), rooms = f.getAll("room").map(String), adults = Math.round(n(f, "adults")), children = Math.max(0, Math.round(n(f, "children")));
  if (!d) go(here, "Giriş ve çıkış tarihini kontrol et");
  if (!rooms.length) go(here, "En az bir oda seç");
  if (!(adults >= 1)) go(here, "Yetişkin sayısını yaz");
  const { error } = await supabase.rpc("save_reservation", {
    p_id: id, p_inn: inn.id, p_customer: null, p_in: d.a, p_out: d.b, p_adults: adults, p_children: children, p_rooms: rooms,
    p_price: Math.max(0, n(f, "price")), p_deposit: Math.max(0, n(f, "deposit")), p_arrival: s(f, "arrival").slice(0, 60), p_note: s(f, "note").slice(0, 300), p_status: null, p_source: null,
  });
  go(here, error ? why(error, "Kaydedilemedi, alanları kontrol et") : "Rezervasyon güncellendi." + (await bedWarning(supabase, rooms, adults + children)));
}

/** Odayı satışa kapat (boya, arıza, kendi kullanımın) */
export async function blockRoom(f: FormData) {
  const { supabase, inn } = await ctx();
  const d = dates(f), rooms = f.getAll("room").map(String);
  if (!d || !rooms.length) go("/app/takvim", "Oda ve tarih seç");
  const { error } = await supabase.rpc("save_reservation", {
    p_id: null, p_inn: inn.id, p_customer: null, p_in: d.a, p_out: d.b, p_adults: 0, p_children: 0, p_rooms: rooms, p_price: 0, p_deposit: 0, p_arrival: null, p_note: s(f, "note").slice(0, 300), p_status: "kapali", p_source: "diger",
  });
  go(`/app/takvim?d=${d.a}`, error ? why(error, "Oda kapatılamadı") : `Oda ${fdate(d.a)} – ${fdate(d.b)} arası satışa kapatıldı`);
}

const STATUS_MSG: Record<string, string> = {
  onayli: "Rezervasyon onaylandı", iceride: "Giriş yapıldı", gelmedi: "Gelmedi olarak işaretlendi, oda boşaldı", iptal: "Rezervasyon iptal edildi, oda boşaldı",
};
export async function setStatus(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "status"), id = s(f, "id"), to = back(f, "/app");
  if (!STATUS_MSG[st]) go(to, "Geçersiz durum");
  const { data: r } = await supabase.from("reservations").select("status,check_in,check_out,adults,children").eq("id", id).maybeSingle();
  if (!r) go(to, "Rezervasyon bulunamadı");
  if (st === "iceride" && r.status !== "cikti" && r.check_in > today()) go(to, "Giriş tarihi henüz gelmedi. Erken geldilerse önce giriş tarihini değiştir.");
  const { error } = await supabase.from("reservations").update({ status: st, ...(st === "iptal" ? { cancelled_by: "isletme" } : {}) }).eq("id", id);
  if (error) go(to, why(error, "Güncellenemedi"));
  if (st === "iceride" && r.status !== "cikti") {
    const { count } = await supabase.from("guests").select("id", { count: "exact", head: true }).eq("reservation_id", id);
    const missing = r.adults + r.children - (count ?? 0);
    go(`/app/rezervasyon/${id}`, missing > 0 ? `Giriş yapıldı. KBS için ${missing} kişinin kimlik bilgisi eksik.` : "Giriş yapıldı. Konaklayanları KBS'ye bildirmeyi unutma.");
  }
  go(to, r.status === "cikti" && st === "iceride" ? "Çıkış geri alındı. Alınan son ödemeyi gerekiyorsa sil." : STATUS_MSG[st]);
}

/** Çıkış: kalan tutar tahsil edilir ya da borca yazılır */
export async function checkOut(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), here = `/app/rezervasyon/${id}`;
  const { data, error } = await supabase.rpc("check_out_reservation", { p_id: id, p_method: method(f) });
  go(here, error || data === "iceride_degil" ? "Çıkış yapılamadı" : data === "borc" ? "Çıkış yapıldı, kalan tutar misafirin borcuna yazıldı" : data === "fazla" ? "Çıkış yapıldı. Misafir fazla ödemiş, iadeyi aşağıdan yaz." : "Çıkış yapıldı, oda temizlik listesine düştü");
}

/** Kapora geldi: ödeme kaydı + rezervasyon onayı */
export async function confirmDeposit(f: FormData) {
  const { supabase, inn } = await ctx();
  const to = back(f, "/app");
  const { data: r } = await supabase.from("reservations").select("id,customer_id,deposit,status").eq("id", s(f, "id")).maybeSingle();
  if (!r || r.status !== "talep") go(to, "Bu rezervasyon onay beklemiyor");
  const { data: t } = await supabase.from("reservation_totals").select("deposit_paid").eq("reservation_id", r.id).maybeSingle();
  const { error } = await supabase.from("reservations").update({ status: "onayli" }).eq("id", r.id);
  if (error) go(to, why(error, "Onaylanamadı"));
  const left = Number(r.deposit) - Number(t?.deposit_paid ?? 0);
  if (left > 0) {
    const { error: e2 } = await supabase.from("payments").insert({ inn_id: inn.id, customer_id: r.customer_id, reservation_id: r.id, kind: "kapora", amount: left, method: method(f) ?? "Havale", date: today() });
    go(to, e2 ? "Rezervasyon onaylandı ama kapora kaydedilemedi, elle ekle" : "Kapora kaydedildi, rezervasyon onaylandı");
  }
  go(to, "Rezervasyon onaylandı");
}

export async function setKeepDeposit(f: FormData) {
  const { supabase } = await ctx();
  const keep = s(f, "keep") === "1";
  const { error } = await supabase.from("reservations").update({ keep_deposit: keep }).eq("id", s(f, "id")).eq("status", "iptal");
  go(back(f, "/app"), error ? "Güncellenemedi" : keep ? "Kapora iade edilmeyecek olarak işaretlendi" : "Kapora yeniden iade edilecek avans oldu");
}

export async function deleteReservation(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("reservations").delete().eq("id", s(f, "id"));
  go(back(f, "/app/takvim"), error ? "Silinemedi" : "Kayıt silindi");
}

// ---------- Ekstralar ----------
export async function addCharge(f: FormData) {
  const { supabase, inn } = await ctx();
  const id = s(f, "reservation_id"), amount = n(f, "amount");
  if (!s(f, "label") || !(amount > 0)) go(`/app/rezervasyon/${id}`, "Ekstranın adını ve tutarını yaz");
  const { error } = await supabase.from("charges").insert({ inn_id: inn.id, reservation_id: id, label: s(f, "label").slice(0, 80), amount });
  go(`/app/rezervasyon/${id}`, error ? "Eklenemedi" : "Ekstra hesaba yazıldı");
}
export async function deleteCharge(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("charges").delete().eq("id", s(f, "id"));
  go(back(f, "/app"), error ? "Silinemedi" : "Ekstra silindi");
}

// ---------- Konaklayanlar ve KBS ----------
export async function saveGuest(f: FormData) {
  const { supabase, inn } = await ctx();
  const id = s(f, "id"), res = s(f, "reservation_id"), to = back(f, `/app/rezervasyon/${res}`), kind = s(f, "doc_kind") in DOC ? s(f, "doc_kind") : "tckn", birth = s(f, "birth_date");
  if (s(f, "name").length < 2) go(to, "Konaklayanın adını yaz");
  if (birth && (!isDate(birth) || birth > today() || birth < "1900-01-02")) go(to, "Doğum tarihini kontrol et");
  const row = {
    name: s(f, "name").slice(0, 100), nationality: s(f, "nationality") || "Türkiye", doc_kind: kind, doc_no: s(f, "doc_no").replace(/\s/g, "").toUpperCase() || null,
    birth_date: birth || null, room_id: s(f, "room_id") || null, seen: on(f, "seen"),
  };
  const { error } = id ? await supabase.from("guests").update(row).eq("id", id) : await supabase.from("guests").insert({ ...row, inn_id: inn.id, reservation_id: res });
  go(to, error ? why(error, "Kaydedilemedi, alanları kontrol et") : id ? "Konaklayan güncellendi" : "Konaklayan eklendi");
}
export async function deleteGuest(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("guests").delete().eq("id", s(f, "id"));
  go(back(f, "/app/kbs"), error ? "Silinemedi" : "Konaklayan silindi");
}
/** KBS'ye elle girilen bildirimi işaretler (uygulama KBS'ye bağlanmaz) */
export async function markKbs(f: FormData) {
  const { supabase } = await ctx();
  const col = s(f, "which") === "out" ? "kbs_out_at" : "kbs_in_at", undo = s(f, "undo") === "1", ids = f.getAll("id").map(String).filter(Boolean);
  if (!ids.length) go(back(f, "/app/kbs"), "Kişi seç");
  const { error } = await supabase.from("guests").update({ [col]: undo ? null : new Date().toISOString() }).in("id", ids);
  go(back(f, "/app/kbs"), error ? "İşaretlenemedi" : undo ? "İşaret kaldırıldı" : `${ids.length} kişi KBS'ye bildirildi olarak işaretlendi`);
}

// ---------- Odalar ve sezonlar ----------
const roomRow = (f: FormData) => ({
  name: s(f, "name"), kind: s(f, "kind") || "Oda", capacity: Math.min(30, Math.max(1, Math.round(n(f, "capacity")) || 2)), price: Math.max(0, n(f, "price")),
  weekend_price: nn(f, "weekend_price"), info: s(f, "info").slice(0, 200) || null, online: on(f, "online"), sort: Math.round(n(f, "sort")),
});
const OWNER_ONLY = "Oda ve fiyatları yalnızca işletme sahibi değiştirebilir";

/** Tek oda ya da "101"den başlayarak birkaç oda birden ekler */
export async function addRooms(f: FormData) {
  const { supabase, inn, owner } = await ctx();
  if (!owner) go("/app/odalar", OWNER_ONLY);
  const row = roomRow(f), count = Math.min(40, Math.max(1, Math.round(n(f, "count")) || 1));
  const m = row.name.match(/^(.*?)(\d+)$/);
  if (count > 1 && !m) go("/app/odalar", "Birden çok oda eklemek için adı sayıyla bitir, ör. 101");
  const rows = [...Array(count)].map((_, i) => ({ ...row, inn_id: inn.id, name: m ? m[1] + (Number(m[2]) + i) : row.name, sort: row.sort + i }));
  const { error } = await supabase.from("rooms").insert(rows);
  go("/app/odalar", error ? (error.code === "23505" ? "Bu adda oda zaten var, hiçbir oda eklenmedi" : "Oda eklenemedi, alanları kontrol et") : count > 1 ? `${count} oda eklendi` : "Oda eklendi");
}
export async function updateRoom(f: FormData) {
  const { supabase, owner } = await ctx();
  if (!owner) go("/app/odalar", OWNER_ONLY);
  const { error } = await supabase.from("rooms").update({ ...roomRow(f), active: on(f, "active") }).eq("id", s(f, "id"));
  go("/app/odalar", error ? (error.code === "23505" ? "Bu adda oda zaten var" : "Kaydedilemedi, alanları kontrol et") : "Oda güncellendi");
}
export async function setClean(f: FormData) {
  const { supabase } = await ctx();
  const clean = s(f, "clean") === "1";
  const { data, error } = await supabase.rpc("set_clean", { p_room: s(f, "id"), p_clean: clean });
  go(back(f, "/app/odalar"), error || !data ? "Güncellenemedi" : clean ? "Oda hazır" : "Oda temizlenecek olarak işaretlendi");
}
export async function addSeason(f: FormData) {
  const { supabase, inn, owner } = await ctx();
  if (!owner) go("/app/odalar", OWNER_ONLY);
  const a = s(f, "starts"), b = s(f, "ends");
  if (!isDate(a) || !isDate(b) || b < a) go("/app/odalar", "Sezonun ilk ve son gecesini kontrol et");
  const { error } = await supabase.from("seasons").insert({ inn_id: inn.id, name: s(f, "name").slice(0, 60) || "Sezon", starts: a, ends: b, pct: Math.round(n(f, "pct")), min_nights: Math.max(1, Math.round(n(f, "min_nights"))) });
  go("/app/odalar", error ? why(error, "Eklenemedi, sayıları kontrol et") : "Sezon eklendi. Yeni rezervasyonların fiyatı buna göre hesaplanır.");
}
export async function deleteSeason(f: FormData) {
  const { supabase, owner } = await ctx();
  if (!owner) go("/app/odalar", OWNER_ONLY);
  const { error } = await supabase.from("seasons").delete().eq("id", s(f, "id"));
  go("/app/odalar", error ? "Silinemedi" : "Sezon silindi");
}

// ---------- Ödemeler ----------
export async function addPayment(f: FormData) {
  const { supabase, inn } = await ctx();
  const to = back(f, "/app/odemeler"), amount = n(f, "amount"), kind = s(f, "kind");
  if (!(amount > 0)) go(to, "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    inn_id: inn.id, customer_id: s(f, "customer_id"), reservation_id: s(f, "reservation_id") || null,
    kind: ["kapora", "iade"].includes(kind) ? kind : "odeme", amount, method: method(f) ?? "Nakit", date: isDate(s(f, "date")) ? s(f, "date") : today(),
  });
  go(to, error ? "Ödeme kaydedilemedi" : kind === "iade" ? "İade kaydedildi" : "Ödeme kaydedildi");
}

export async function deletePayment(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("payments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/odemeler"), error ? "Silinemedi" : "Ödeme silindi");
}

// ---------- Ayarlar ----------
export async function updateSettings(f: FormData) {
  const { supabase, inn, owner } = await ctx();
  if (!owner) go("/app/ayarlar", "Ayarları yalnızca işletme sahibi değiştirebilir");
  const kind = s(f, "kind"), a = s(f, "check_in_time"), b = s(f, "check_out_time");
  if (!isTime(a) || !isTime(b)) go("/app/ayarlar", "Giriş ve çıkış saatini kontrol et");
  const { error } = await supabase.rpc("update_inn", {
    p_id: inn.id,
    p: {
      name: s(f, "name") || inn.name, kind: kind in KINDS ? kind : inn.kind, phone: s(f, "phone"), address: s(f, "address"), about: s(f, "about").slice(0, 600),
      booking_enabled: on(f, "booking"), auto_confirm: on(f, "auto_confirm"), check_in_time: a, check_out_time: b, min_nights: n(f, "min_nights"), ahead_days: n(f, "ahead_days"),
      deposit_pct: n(f, "deposit_pct"), hold_hours: n(f, "hold_hours"), cancel_days: n(f, "cancel_days"), id_keep_days: n(f, "id_keep_days"),
      deposit_note: s(f, "deposit_note").slice(0, 300), arrival_note: s(f, "arrival_note").slice(0, 600),
    },
  });
  go("/app/ayarlar", error ? "Kaydedilemedi, sayıları kontrol et" : "Ayarlar kaydedildi");
}
