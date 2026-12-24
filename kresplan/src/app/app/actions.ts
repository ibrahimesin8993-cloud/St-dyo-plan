"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSchool, access } from "@/lib/school";
import { ATT, CHILD, MEAL, isDate, isTime, monthName, nowTime, today } from "@/lib/util";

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

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü (veritabanı RLS ile de engeller) */
async function ctx() {
  const c = await requireSchool();
  if (!access(c.school).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}
/** Öğretmenin yapamayacağı işlemler için */
async function office() {
  const c = await ctx();
  if (!c.office) go("/app", "Bu işlemi yalnızca büro yapabilir");
  return c;
}
const FULL = "Sınıfın kontenjanı dolu. Başka sınıf seç ya da Sınıflar sayfasından kontenjanı artır.";

// ---------- Çocuklar ----------
export async function addChild(f: FormData) {
  const { supabase, school } = await office();
  const fb = "/app/cocuklar";
  if (s(f, "name").length < 2 || s(f, "g_name").length < 2) go(fb, "Çocuğun ve velinin adı gerekli");
  const { data, error } = await supabase.from("children").insert({
    school_id: school.id, name: s(f, "name"), class_id: s(f, "class_id") || null,
    birth_date: isDate(s(f, "birth_date")) ? s(f, "birth_date") : null,
    start_date: isDate(s(f, "start_date")) ? s(f, "start_date") : today(),
    consent_at: f.get("consent") === "on" ? new Date().toISOString() : null,
  }).select("id").single();
  if (error || !data) go(fb, error?.code === "KR001" ? FULL : "Çocuk eklenemedi, alanları kontrol et");
  const here = `/app/cocuklar/${data.id}`;
  const g = await supabase.from("guardians").insert({
    school_id: school.id, child_id: data.id, name: s(f, "g_name"), relation: s(f, "g_relation") || "Veli", phone: s(f, "g_phone") || null,
  });
  // Ücret boş bırakılırsa sınıfın liste ücreti geçerli olur (veritabanı doldurur)
  const p = s(f, "monthly_fee") !== "" ? await supabase.from("fee_plans").update({ monthly_fee: n(f, "monthly_fee") }).eq("child_id", data.id) : { error: null };
  go(here, g.error || p.error ? "Çocuk eklendi ama veli veya ücret kaydedilemedi; aşağıdan tamamla" : "Çocuk eklendi. Teslim alabilecek diğer kişileri de ekle.");
}

export async function updateChild(f: FormData) {
  const { supabase } = await office();
  const id = s(f, "id"), here = `/app/cocuklar/${id}`;
  const { data: old } = await supabase.from("children").select("consent_at,photo_consent_at").eq("id", id).maybeSingle();
  const now = new Date().toISOString();
  const { error } = await supabase.from("children").update({
    name: s(f, "name"), class_id: s(f, "class_id") || null, birth_date: isDate(s(f, "birth_date")) ? s(f, "birth_date") : null,
    ...(isDate(s(f, "start_date")) ? { start_date: s(f, "start_date") } : {}), note: s(f, "note") || null,
    consent_at: f.get("consent") === "on" ? old?.consent_at ?? now : null,
    photo_consent_at: f.get("photo") === "on" ? old?.photo_consent_at ?? now : null,
  }).eq("id", id);
  go(here, error ? (error.code === "KR001" ? FULL : "Kaydedilemedi, alanları kontrol et") : "Kaydedildi");
}

export async function setChildStatus(f: FormData) {
  const { supabase } = await office();
  const id = s(f, "id"), st = s(f, "status"), here = `/app/cocuklar/${id}`;
  if (!Object.hasOwn(CHILD, st)) go(here, "Geçersiz durum");
  // Aday kesinleşirken okula başlama tarihi de yazılır
  const start = isDate(s(f, "start_date")) ? { start_date: s(f, "start_date") } : {};
  const { error } = await supabase.from("children").update({ status: st, ...start }).eq("id", id);
  go(here, error ? (error.code === "KR001" ? FULL : "Güncellenemedi") : `Durum: ${CHILD[st][0]}`);
}

/** KVKK silme talebi: deneme süresi dolmuş olsa da çalışır, yalnızca kurucu/müdür yapabilir */
export async function deleteChild(f: FormData) {
  const { supabase, owner } = await requireSchool();
  const id = s(f, "id");
  if (!owner) go(`/app/cocuklar/${id}`, "Çocuğu kalıcı olarak yalnızca okul sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(`/app/cocuklar/${id}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("children").delete().eq("id", id).select("id");
  go("/app/cocuklar", error || !data?.length ? "Silinemedi" : "Çocuk ve tüm kayıtları kalıcı olarak silindi");
}

// ---------- Veliler ve teslim alabilecek kişiler ----------
export async function saveGuardian(f: FormData) {
  const { supabase, school } = await office();
  const child_id = s(f, "child_id"), id = s(f, "id"), here = `/app/cocuklar/${child_id}`;
  const row = {
    name: s(f, "name"), relation: s(f, "relation") || "Veli", phone: s(f, "phone") || null, email: s(f, "email") || null,
    can_pickup: f.get("can_pickup") === "on",
  };
  const { error } = id
    ? await supabase.from("guardians").update(row).eq("id", id)
    : await supabase.from("guardians").insert({ ...row, school_id: school.id, child_id, sort: 10 });
  go(here, error ? "Kişi kaydedilemedi, alanları kontrol et" : "Kişi kaydedildi");
}

/** Mesajların gideceği veliyi seçer: en küçük sıra numarası bu kişinin olur */
export async function setPrimaryGuardian(f: FormData) {
  const { supabase } = await office();
  const child_id = s(f, "child_id"), here = `/app/cocuklar/${child_id}`;
  const { data } = await supabase.from("guardians").select("sort").eq("child_id", child_id).order("sort").limit(1);
  const { error } = await supabase.from("guardians").update({ sort: (data?.[0]?.sort ?? 0) - 1 }).eq("id", s(f, "id"));
  go(here, error ? "Değiştirilemedi" : "Mesajlar artık bu kişiye gidecek");
}

export async function deleteGuardian(f: FormData) {
  const { supabase } = await office();
  const { error } = await supabase.from("guardians").delete().eq("id", s(f, "id"));
  go(`/app/cocuklar/${s(f, "child_id")}`, error ? "Silinemedi" : "Kişi silindi");
}

/** Bilgi sayfası bağlantısı yanlış kişiye gittiyse yenile; eskisi çalışmaz olur */
export async function renewLink(f: FormData) {
  const { supabase } = await office();
  const id = s(f, "child_id");
  const { error } = await supabase.from("child_links").update({ token: crypto.randomUUID() }).eq("child_id", id);
  go(`/app/cocuklar/${id}`, error ? "Bağlantı yenilenemedi" : "Yeni bağlantı oluşturuldu, eskisi artık çalışmıyor");
}

// ---------- Sağlık bilgisi (özel nitelikli veri) ----------
export async function saveHealth(f: FormData) {
  const { supabase, school, care } = await ctx();
  const child_id = s(f, "child_id"), here = `/app/cocuklar/${child_id}`;
  if (!care) go(here, "Sağlık bilgisini yalnızca kurucu/müdür ve öğretmen girebilir");
  if (f.get("consent") !== "on") go(here, "Velinin açık rızası olmadan sağlık bilgisi kaydedilemez");
  const { data: old } = await supabase.from("child_health").select("consent_at").eq("child_id", child_id).maybeSingle();
  const row = {
    allergies: s(f, "allergies") || null, medication: s(f, "medication") || null, emergency: s(f, "emergency") || null,
    updated_at: new Date().toISOString(),
  };
  const { error } = old
    ? await supabase.from("child_health").update(row).eq("child_id", child_id)
    : await supabase.from("child_health").insert({ ...row, school_id: school.id, child_id, consent_at: new Date().toISOString() });
  go(here, error ? "Sağlık bilgisi kaydedilemedi" : "Sağlık bilgisi kaydedildi");
}

/** Rıza geri alındı: kayıt tamamen silinir (deneme süresi dolmuş olsa da) */
export async function deleteHealth(f: FormData) {
  const { supabase, care } = await requireSchool();
  const id = s(f, "child_id"), here = `/app/cocuklar/${id}`;
  if (!care) go(here, "Bu işlemi yalnızca kurucu/müdür ve öğretmen yapabilir");
  const { data, error } = await supabase.from("child_health").delete().eq("child_id", id).select("child_id");
  go(here, error || !data?.length ? "Silinemedi" : "Sağlık bilgisi ve rıza kaydı silindi");
}

// ---------- Yoklama ve gün raporu ----------
function attError(e: { code?: string; message?: string }): string {
  if (e.code === "KR002") return "İleri bir tarihe 'Geldi' yazılamaz; önceden yalnızca 'İzinli' işaretleyebilirsin";
  if (e.code === "KR003") return "Bu kişinin çocuğu teslim alma yetkisi yok";
  if (e.message?.includes("out_after_in")) return "Çıkış saati geliş saatinden önce olamaz";
  return "Kaydedilemedi, tekrar dene";
}

export async function saveAttendance(f: FormData) {
  const { supabase, school } = await ctx();
  const fb = back(f, "/app/yoklama"), date = s(f, "date");
  if (!isDate(date)) go(fb, "Tarih seç");
  const rows = [...new Set(f.getAll("ids").map(String))].filter((id) => Object.hasOwn(ATT, s(f, `st_${id}`))).map((id) => {
    const status = s(f, `st_${id}`), t = s(f, `in_${id}`);
    return {
      school_id: school.id, child_id: id, date, status,
      in_time: status !== "geldi" ? null : isTime(t) ? t : date === today() ? nowTime() : null,
    };
  });
  if (!rows.length) go(fb, "Henüz kimseyi işaretlemedin");
  const { error } = await supabase.from("attendance").upsert(rows, { onConflict: "child_id,date" });
  go(fb, error ? attError(error) : `Yoklama kaydedildi: ${rows.filter((r) => r.status === "geldi").length} geldi, ${rows.filter((r) => r.status !== "geldi").length} gelmedi`);
}

export async function saveDay(f: FormData) {
  const { supabase, school } = await ctx();
  const child_id = s(f, "child_id"), date = s(f, "date");
  const fb = `/app/gun/${child_id}?d=${date}`;
  if (!isDate(date)) go("/app/yoklama", "Tarih seç");
  const nap = s(f, "nap_min"), out = s(f, "out_time"), who = s(f, "picked_up_by");
  if (who && !isTime(out)) go(fb, "Teslim alan kişiyi seçtiysen çıkış saatini de yaz");
  const { error } = await supabase.from("attendance").upsert({
    school_id: school.id, child_id, date, status: "geldi",
    in_time: isTime(s(f, "in_time")) ? s(f, "in_time") : null, out_time: isTime(out) ? out : null, picked_up_by: who || null,
    meal: Object.hasOwn(MEAL, s(f, "meal")) ? s(f, "meal") : null, nap_min: nap === "" ? null : Math.round(n(f, "nap_min")), note: s(f, "note") || null,
  }, { onConflict: "child_id,date" });
  go(fb, error ? attError(error) : out ? "Kaydedildi, çocuk teslim edildi" : "Gün raporu kaydedildi");
}

// ---------- Duyurular ----------
export async function addAnnouncement(f: FormData) {
  const { supabase, school, office: isOffice } = await ctx();
  const class_id = s(f, "class_id") || null, fb = "/app/duyurular";
  if (!isOffice && !class_id) go(fb, "Duyuru için sınıfını seç");
  if (s(f, "title").length < 2 || s(f, "body").length < 2) go(fb, "Başlık ve metin gerekli");
  const { data, error } = await supabase.from("announcements").insert({
    school_id: school.id, class_id, title: s(f, "title"), body: s(f, "body"), event_date: isDate(s(f, "event_date")) ? s(f, "event_date") : null,
  }).select("id").single();
  if (error || !data) go(fb, "Duyuru kaydedilemedi, alanları kontrol et");
  go(`/app/duyurular/${data.id}`, "Duyuru yayında: velilerin sayfasında görünüyor. İstersen WhatsApp ile de gönder.");
}

export async function deleteAnnouncement(f: FormData) {
  const { supabase } = await office();
  const { error } = await supabase.from("announcements").delete().eq("id", s(f, "id"));
  go("/app/duyurular", error ? "Silinemedi" : "Duyuru silindi");
}

// ---------- Aidat ve ödemeler ----------
export async function generateDues(f: FormData) {
  const { supabase, school } = await office();
  const month = s(f, "month"), fb = `/app/aidat?ay=${month}`;
  if (!isDate(month + "-01")) go("/app/aidat", "Ay seç");
  const { data, error } = await supabase.rpc("generate_dues", { p_school: school.id, p_month: month + "-01" });
  go(fb, error ? "Aidatlar oluşturulamadı (en fazla 12 ay ileri veya geri)" : Number(data) ? `${monthName(month)}: ${data} çocuğa aidat yazıldı` : "Yazılacak yeni aidat yok. Ücreti girilmemiş çocuklar atlanır.");
}

export async function setFee(f: FormData) {
  const { supabase, school } = await office();
  const child_id = s(f, "child_id"), here = `/app/cocuklar/${child_id}`;
  if (n(f, "monthly_fee") < 0 || isNaN(n(f, "monthly_fee"))) go(here, "Ücreti kontrol et");
  const { error } = await supabase.from("fee_plans").upsert({ child_id, school_id: school.id, monthly_fee: n(f, "monthly_fee") }, { onConflict: "child_id" });
  go(here, error ? "Ücret kaydedilemedi" : "Aylık ücret kaydedildi. Bundan sonra oluşturulan aidatlarda geçerli olur.");
}

export async function addExtra(f: FormData) {
  const { supabase, school } = await office();
  const child_id = s(f, "child_id"), here = `/app/cocuklar/${child_id}`, due = s(f, "due_date");
  if (!(n(f, "amount") > 0) || !isDate(due)) go(here, "Tutar ve tarih gir");
  const { error } = await supabase.from("dues").insert({
    school_id: school.id, child_id, kind: "ek", period: due.slice(0, 8) + "01", due_date: due, amount: n(f, "amount"), note: s(f, "note").slice(0, 120) || "Ek ücret",
  });
  go(here, error ? "Eklenemedi" : "Ek ücret eklendi");
}

export async function deleteDue(f: FormData) {
  const { supabase } = await office();
  const { error } = await supabase.from("dues").delete().eq("id", s(f, "id"));
  go(back(f, "/app/aidat"), error ? "Silinemedi" : "Borç kaydı silindi");
}

export async function addPayment(f: FormData) {
  const { supabase, school } = await office();
  const fb = back(f, "/app/aidat");
  if (!(n(f, "amount") > 0)) go(fb, "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    school_id: school.id, child_id: s(f, "child_id"), amount: n(f, "amount"),
    method: METHODS.includes(s(f, "method")) ? s(f, "method") : "Nakit", date: isDate(s(f, "date")) ? s(f, "date") : today(),
  });
  go(fb, error ? "Ödeme kaydedilemedi" : "Ödeme kaydedildi");
}

export async function deletePayment(f: FormData) {
  const { supabase } = await office();
  const { error } = await supabase.from("payments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/aidat"), error ? "Silinemedi" : "Ödeme silindi");
}

// ---------- Sınıflar ----------
export async function saveClass(f: FormData) {
  const { supabase, school } = await office();
  const row = {
    name: s(f, "name"), ages: s(f, "ages") || null, teacher: s(f, "teacher") || null, capacity: Math.round(n(f, "capacity")),
    monthly_fee: n(f, "monthly_fee"), online: f.get("online") === "on",
  };
  const id = s(f, "id");
  const { error } = id
    ? await supabase.from("classes").update({ ...row, active: f.get("active") === "on" }).eq("id", id)
    : await supabase.from("classes").insert({ ...row, school_id: school.id, sort: 99 });
  go("/app/siniflar", error ? "Sınıf kaydedilemedi, alanları kontrol et" : "Sınıf kaydedildi");
}

// ---------- Ayarlar ----------
export async function updateSettings(f: FormData) {
  const { supabase, school, owner } = await requireSchool();
  if (!owner) go("/app/ayarlar", "Ayarları yalnızca okul sahibi değiştirebilir");
  const { error } = await supabase.rpc("update_school", {
    p_id: school.id, p_name: s(f, "name") || school.name, p_city: s(f, "city"), p_phone: s(f, "phone"),
    p_days: f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6), p_due_day: Math.round(n(f, "due_day")),
    p_fees: f.get("fees") === "on", p_booking: f.get("booking") === "on",
  });
  go("/app/ayarlar", error ? "Kaydedilemedi, alanları kontrol et" : "Ayarlar kaydedildi");
}
