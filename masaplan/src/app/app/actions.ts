"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRestaurant, access } from "@/lib/rest";
import { KINDS, OCCASION, isDate, isTime, serviceAt, serviceToday, today } from "@/lib/util";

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
  if (e?.code === "23P01") return "Seçilen masa bu saatte dolu. Başka masa ya da saat seç.";
  if (e?.code === "23505" && e.message?.includes("phone")) return "Bu telefon başka bir misafirde kayıtlı";
  if (e?.code === "23505") return "Bu ad ya da gün zaten kayıtlı";
  return fallback;
}
const METHODS = ["Kart", "Nakit", "Havale"];
const method = (f: FormData) => (METHODS.includes(s(f, "method")) ? s(f, "method") : null);

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü (veritabanı RLS ile de engeller) */
async function ctx() {
  const c = await requireRestaurant();
  if (!access(c.rest).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}

// ---------- Misafirler ----------
const customerRow = (f: FormData) => ({
  name: s(f, "name"), phone: s(f, "phone") || null, company: s(f, "company") || null, email: s(f, "email") || null, note: s(f, "note") || null,
});

export async function addCustomer(f: FormData) {
  const { supabase, rest } = await ctx();
  if (s(f, "name").length < 2) go("/app/misafirler", "Ad soyad gerekli");
  const { data, error } = await supabase.from("customers").insert({
    ...customerRow(f), restaurant_id: rest.id, consent_at: on(f, "consent") ? new Date().toISOString() : null,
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
  const { supabase, owner } = await requireRestaurant(); // KVKK silme talebi deneme bitse de yerine getirilebilir
  const id = s(f, "id");
  if (!owner) go(`/app/misafirler/${id}`, "Misafiri kalıcı olarak yalnızca işletme sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(`/app/misafirler/${id}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("customers").delete().eq("id", id).select("id");
  go("/app/misafirler", error || !data?.length ? "Silinemedi" : "Misafir ve tüm kayıtları kalıcı olarak silindi");
}

// ---------- Rezervasyonlar ----------
/** Formdaki masa seçimi; toplam koltuk yetmiyorsa uyarı metni de döner */
async function pickTables(supabase: Awaited<ReturnType<typeof ctx>>["supabase"], f: FormData, party: number) {
  const ids = f.getAll("table").map(String).filter(Boolean);
  if (!ids.length) return { ids, warn: " Masa seçilmedi, masa planından atamayı unutma." };
  const { data } = await supabase.from("tables").select("seats").in("id", ids);
  const seats = (data ?? []).reduce((a, t) => a + t.seats, 0);
  return { ids, warn: seats < party ? ` Dikkat: seçilen masalar ${seats} kişilik, grup ${party} kişi.` : "" };
}

export async function addReservation(f: FormData) {
  const { supabase, rest } = await ctx();
  const day = s(f, "day"), time = s(f, "time"), walkin = s(f, "source") === "kapida";
  const fail = back(f, `/app/masa-plani?d=${isDate(day) ? day : ""}&yeni=1`);
  const party = Math.round(n(f, "party")), mins = Math.round(n(f, "minutes")) || rest.stay_minutes;
  if (!(party >= 1)) go(fail, "Kişi sayısını yaz");
  if (!walkin && (!isDate(day) || !isTime(time))) go(fail, "Tarih ve saat seç");
  const name = s(f, "name"), phone = s(f, "phone"), key = phone.replace(/\D/g, "").slice(-10);
  if (!walkin && name.length < 2 && !s(f, "customer_id")) go(fail, "Misafirin adını yaz");
  // Önce listeden seçilen, sonra telefonu aynı olan misafir; yoksa yeni kayıt
  let customer = s(f, "customer_id") || null;
  if (!customer && key.length === 10) {
    const { data } = await supabase.from("customers").select("id").eq("phone_key", key).maybeSingle();
    customer = data?.id ?? null;
  }
  let fresh = false;
  if (!customer && name.length >= 2) {
    const { data, error } = await supabase.from("customers").insert({
      restaurant_id: rest.id, name, phone: phone || null, consent_at: on(f, "consent") ? new Date().toISOString() : null,
    }).select("id").single();
    if (error || !data) go(fail, why(error, "Misafir kaydedilemedi, adı ve telefonu kontrol et"));
    customer = data.id; fresh = true;
  }
  const { ids, warn } = await pickTables(supabase, f, party);
  if (walkin && !ids.length) go(fail, "Masa seç");
  const { data: id, error } = await supabase.rpc("save_reservation", {
    p_id: null, p_restaurant: rest.id, p_customer: customer, p_guest: null,
    p_starts: walkin ? new Date().toISOString() : serviceAt(day, time, rest.open_to), p_minutes: mins, p_party: party, p_tables: ids,
    p_occasion: s(f, "occasion") in OCCASION ? s(f, "occasion") : null, p_note: s(f, "note"), p_deposit: Math.max(0, n(f, "deposit")),
    p_status: walkin ? "oturdu" : "planli", p_source: walkin ? "kapida" : "telefon",
  });
  if (error || !id) {
    if (fresh) await supabase.from("customers").delete().eq("id", customer!); // yarım kalan kayıt bırakma
    go(fail, why(error, "Rezervasyon eklenemedi, alanları kontrol et"));
  }
  if (walkin) go("/app/salon", "Misafir oturdu." + warn);
  if (on(f, "deposit_paid") && n(f, "deposit") > 0 && customer) {
    await supabase.from("payments").insert({
      restaurant_id: rest.id, customer_id: customer, reservation_id: id, kind: "kapora", amount: n(f, "deposit"), method: method(f) ?? "Havale", date: today(),
    });
  }
  go(`/app/masa-plani?d=${day}`, `${time} için ${party} kişilik rezervasyon eklendi.${warn}`);
}

export async function editReservation(f: FormData) {
  const { supabase, rest } = await ctx();
  const id = s(f, "id"), here = `/app/rezervasyon/${id}`, day = s(f, "day"), time = s(f, "time"), party = Math.round(n(f, "party"));
  if (!isDate(day) || !isTime(time) || !(party >= 1)) go(here, "Tarih, saat ve kişi sayısını kontrol et");
  const { ids, warn } = await pickTables(supabase, f, party);
  const { error } = await supabase.rpc("save_reservation", {
    p_id: id, p_restaurant: rest.id, p_customer: null, p_guest: null, p_starts: serviceAt(day, time, rest.open_to),
    p_minutes: Math.round(n(f, "minutes")) || rest.stay_minutes, p_party: party, p_tables: ids,
    p_occasion: s(f, "occasion") in OCCASION ? s(f, "occasion") : null, p_note: s(f, "note"), p_deposit: Math.max(0, n(f, "deposit")), p_status: null, p_source: null,
  });
  go(here, error ? why(error, "Kaydedilemedi, alanları kontrol et") : "Rezervasyon güncellendi." + warn);
}

const STATUS_MSG: Record<string, string> = {
  planli: "Rezervasyon onaylandı", oturdu: "Misafir oturdu", gelmedi: "Gelmedi olarak işaretlendi, masa boşaldı", iptal: "Rezervasyon iptal edildi, masa boşaldı",
};
export async function setStatus(f: FormData) {
  const { supabase, rest } = await ctx();
  const st = s(f, "status"), id = s(f, "id"), to = back(f, "/app");
  if (!STATUS_MSG[st]) go(to, "Geçersiz durum");
  const { data: r } = await supabase.from("reservations").select("status,starts_at").eq("id", id).maybeSingle();
  if (!r) go(to, "Rezervasyon bulunamadı");
  const undo = r.status === "tamam" && st === "oturdu";
  const { error } = await supabase.from("reservations").update({
    status: st, ...(st === "iptal" ? { cancelled_by: "isletme" } : {}),
    // Yanlışlıkla kaldırılan masa: bitiş saati ileri alınır, yazılan hesap silinir
    ...(undo ? { total: null, ends_at: new Date(Math.max(new Date(r.starts_at).getTime() + rest.stay_minutes * 60000, Date.now() + 30 * 60000)).toISOString() } : {}),
  }).eq("id", id);
  if (!error && undo) await supabase.from("payments").delete().eq("reservation_id", id).eq("kind", "hesap");
  go(to, error ? why(error, "Güncellenemedi") : undo ? "Geri alındı, masa yeniden dolu" : STATUS_MSG[st]);
}

/** Masa kalktı: isteğe bağlı hesap tutarı. Yöntem "Cari" ise tutar misafirin borcuna yazılır */
export async function closeTable(f: FormData) {
  const { supabase } = await ctx();
  const total = nn(f, "total");
  if (total !== null && !(total >= 0)) go(back(f, "/app/salon"), "Hesap tutarını kontrol et");
  const { data, error } = await supabase.rpc("close_reservation", { p_id: s(f, "id"), p_total: total, p_method: method(f) });
  if (!error && data === "misafir_gerekli") go(back(f, "/app/salon"), "Cariye yazmak için rezervasyonun kayıtlı bir misafiri olmalı");
  go(back(f, "/app/salon"), error || data !== "ok" ? "Masa kapatılamadı" : total !== null && !method(f) ? "Masa kalktı, hesap cariye yazıldı" : "Masa kalktı, boşaldı");
}

/** Kapora geldi: ödeme kaydı + rezervasyon onayı */
export async function confirmDeposit(f: FormData) {
  const { supabase, rest } = await ctx();
  const to = back(f, "/app");
  const { data: r } = await supabase.from("reservations").select("id,customer_id,deposit,status").eq("id", s(f, "id")).maybeSingle();
  if (!r || r.status !== "talep") go(to, "Bu rezervasyon onay beklemiyor");
  const { error } = await supabase.from("reservations").update({ status: "planli" }).eq("id", r.id);
  if (error) go(to, why(error, "Onaylanamadı"));
  if (Number(r.deposit) > 0 && r.customer_id) {
    const { error: e2 } = await supabase.from("payments").insert({
      restaurant_id: rest.id, customer_id: r.customer_id, reservation_id: r.id, kind: "kapora", amount: r.deposit, method: method(f) ?? "Havale", date: today(),
    });
    if (e2) go(to, "Rezervasyon onaylandı ama kapora kaydedilemedi, elle ekle");
    go(to, "Kapora kaydedildi, rezervasyon onaylandı");
  }
  go(to, "Rezervasyon onaylandı");
}

export async function deleteReservation(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("reservations").delete().eq("id", s(f, "id"));
  go(back(f, "/app/masa-plani"), error ? "Silinemedi" : "Rezervasyon silindi");
}

// ---------- Masalar ----------
const tableRow = (f: FormData) => {
  const seats = Math.min(60, Math.max(1, Math.round(n(f, "seats")) || 4));
  return { name: s(f, "name"), area: s(f, "area") || "Salon", seats, min_party: Math.min(seats, Math.max(1, Math.round(n(f, "min_party")) || 1)), online: on(f, "online"), sort: Math.round(n(f, "sort")) };
};

/** Tek masa ya da "M1"den başlayarak birkaç masa birden ekler */
export async function addTables(f: FormData) {
  const { supabase, rest } = await ctx();
  const row = tableRow(f), count = Math.min(40, Math.max(1, Math.round(n(f, "count")) || 1));
  const m = row.name.match(/^(.*?)(\d+)$/);
  if (count > 1 && !m) go("/app/masalar", "Birden çok masa eklemek için adı sayıyla bitir, ör. M1");
  const rows = [...Array(count)].map((_, i) => ({ ...row, restaurant_id: rest.id, name: m ? m[1] + (Number(m[2]) + i) : row.name, sort: row.sort + i }));
  const { error } = await supabase.from("tables").insert(rows);
  go("/app/masalar", error ? (error.code === "23505" ? "Bu adda masa zaten var, hiçbir masa eklenmedi" : "Masa eklenemedi, alanları kontrol et") : count > 1 ? `${count} masa eklendi` : "Masa eklendi");
}

export async function updateTable(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("tables").update({ ...tableRow(f), active: on(f, "active") }).eq("id", s(f, "id"));
  go("/app/masalar", error ? (error.code === "23505" ? "Bu adda masa zaten var" : "Kaydedilemedi") : "Masa güncellendi");
}

// ---------- Ödemeler ----------
export async function addPayment(f: FormData) {
  const { supabase, rest } = await ctx();
  const to = back(f, "/app/odemeler"), amount = n(f, "amount"), kind = s(f, "kind");
  if (!(amount > 0)) go(to, "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    restaurant_id: rest.id, customer_id: s(f, "customer_id"), reservation_id: s(f, "reservation_id") || null,
    kind: ["kapora", "iade"].includes(kind) ? kind : "hesap", amount, method: method(f) ?? "Nakit", date: isDate(s(f, "date")) ? s(f, "date") : today(),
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
  const { supabase, rest, owner } = await ctx();
  if (!owner) go("/app/ayarlar", "Ayarları yalnızca işletme sahibi değiştirebilir");
  const from = n(f, "open_from"), to = n(f, "open_to");
  if (!(to > from) || to - 24 > from) go("/app/ayarlar", "Açılış ve kapanış saatlerini kontrol et");
  const kind = s(f, "kind"), depositFrom = nn(f, "deposit_from"), per = Math.max(0, n(f, "deposit_per"));
  if (depositFrom !== null && !(per > 0)) go("/app/ayarlar", "Kapora için kişi başı tutar da yaz");
  const { error } = await supabase.rpc("update_restaurant", {
    p_id: rest.id,
    p: {
      name: s(f, "name") || rest.name, kind: kind in KINDS ? kind : rest.kind, phone: s(f, "phone"), address: s(f, "address"),
      booking_enabled: on(f, "booking"), open_days: f.getAll("days").map(Number), open_from: from, open_to: to, last_before: n(f, "last_before"),
      stay_minutes: n(f, "stay_minutes"), grace_minutes: n(f, "grace_minutes"), max_party: n(f, "max_party"), pace: nn(f, "pace"), auto_confirm: on(f, "auto_confirm"),
      cancel_hours: n(f, "cancel_hours"), noshow_limit: n(f, "noshow_limit"), deposit_from: depositFrom, deposit_per: per, deposit_note: s(f, "deposit_note").slice(0, 300),
    },
  });
  go("/app/ayarlar", error ? "Kaydedilemedi, sayıları kontrol et" : "Ayarlar kaydedildi");
}

export async function addClosure(f: FormData) {
  const { supabase, rest } = await ctx();
  const day = s(f, "day");
  if (!isDate(day) || day < serviceToday(rest.open_to)) go("/app/ayarlar", "Bugün ya da sonrası için bir gün seç");
  const { error } = await supabase.from("closures").insert({ restaurant_id: rest.id, day, reason: s(f, "reason").slice(0, 100) || null });
  if (error) go("/app/ayarlar", why(error, "Eklenemedi"));
  const { count } = await supabase.from("reservations").select("id", { count: "exact", head: true }).eq("day", day).in("status", ["talep", "planli"]);
  go("/app/ayarlar", "Gün online rezervasyona kapatıldı." + (count ? ` O gün ${count} rezervasyon var, misafirleri arayıp haber ver.` : ""));
}

export async function deleteClosure(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("closures").delete().eq("id", s(f, "id"));
  go("/app/ayarlar", "Gün yeniden rezervasyona açıldı");
}
