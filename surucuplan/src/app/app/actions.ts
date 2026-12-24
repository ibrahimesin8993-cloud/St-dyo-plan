"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSchool, access } from "@/lib/school";
import { DOCS, EXAM, GUARDIAN_DOC, RESULT, STUDENT, addMonths, at, fdate, isDate, isTime, today } from "@/lib/util";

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
/** Usta öğreticinin yapamayacağı işlemler için */
async function office() {
  const c = await ctx();
  if (!c.office) go("/app", "Bu işlemi yalnızca büro yapabilir");
  return c;
}

/** Ders kaydı hatalarını Türkçe açıklar */
function lessonError(e: { code?: string; message?: string }): string {
  if (e.code === "DL001") return "Bir kursiyer günde en fazla 2 direksiyon dersi alabilir";
  if (e.code === "DL002") return "Direksiyon dersi 07:00 ile 23:00 arasında olmalı";
  if (e.code === "23P01") {
    if (e.message?.includes("vehicle")) return "Bu araç bu saatte başka bir derste";
    if (e.message?.includes("student")) return "Kursiyerin bu saatte başka bir dersi var";
    return "Usta öğreticinin bu saatte başka bir dersi var";
  }
  return "Ders kaydedilemedi, alanları kontrol et";
}

// ---------- Kursiyerler ----------
const studentRow = (f: FormData) => ({
  name: s(f, "name"), phone: s(f, "phone") || null, email: s(f, "email") || null,
  birth_date: isDate(s(f, "birth_date")) ? s(f, "birth_date") : null,
  guardian_name: s(f, "guardian_name") || null, guardian_phone: s(f, "guardian_phone") || null,
  term: s(f, "term") || null, note: s(f, "note") || null,
});

export async function addStudent(f: FormData) {
  const { supabase, school } = await office();
  const fb = "/app/kursiyerler";
  if (s(f, "name").length < 2) go(fb, "Ad soyad gerekli");
  const { data: p } = await supabase.from("packages").select("id,license,drive_hours").eq("id", s(f, "package_id")).maybeSingle();
  if (!p) go(fb, "Önce Tanımlar sayfasından bir paket ekle ve burada seç");
  const { data, error } = await supabase.from("students").insert({
    ...studentRow(f), school_id: school.id, package_id: p.id, license: p.license, drive_hours: p.drive_hours,
    consent_at: f.get("consent") === "on" ? new Date().toISOString() : null,
  }).select("id").single();
  if (error || !data) go(fb, "Kursiyer eklenemedi, alanları kontrol et");
  go(`/app/kursiyerler/${data.id}`, "Kursiyer eklendi. Şimdi evrakı işaretle ve taksit planını oluştur.");
}

export async function updateStudent(f: FormData) {
  const { supabase } = await office();
  const id = s(f, "id");
  const { data: old } = await supabase.from("students").select("consent_at").eq("id", id).maybeSingle();
  const { error } = await supabase.from("students").update({
    ...studentRow(f), license: s(f, "license") || "B", drive_hours: Math.round(n(f, "drive_hours")),
    consent_at: f.get("consent") === "on" ? old?.consent_at ?? new Date().toISOString() : null,
  }).eq("id", id);
  go(`/app/kursiyerler/${id}`, error ? "Kaydedilemedi, alanları kontrol et" : "Kaydedildi");
}

export async function setStudentStatus(f: FormData) {
  const { supabase } = await office();
  const id = s(f, "id"), st = s(f, "status");
  const fb = back(f, `/app/kursiyerler/${id}`);
  if (!(st in STUDENT)) go(fb, "Geçersiz durum");
  const { error } = await supabase.from("students").update({ status: st }).eq("id", id);
  if (error) go(fb, "Güncellenemedi");
  let extra = "";
  if (st === "ayrildi") {
    const { data } = await supabase.from("lessons").update({ status: "iptal" }).eq("student_id", id).eq("status", "planli")
      .gt("starts_at", new Date().toISOString()).select("id");
    if (data?.length) extra = `, ${data.length} ileri tarihli dersi iptal edildi`;
  }
  go(fb, `Kursiyer durumu: ${STUDENT[st][0]}${extra}`);
}

/** KVKK silme talebi: deneme süresi dolmuş olsa da çalışır, yalnızca kurucu yapabilir */
export async function deleteStudent(f: FormData) {
  const { supabase, owner } = await requireSchool();
  const id = s(f, "id");
  if (!owner) go(`/app/kursiyerler/${id}`, "Kursiyeri kalıcı olarak yalnızca kurs sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(`/app/kursiyerler/${id}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("students").delete().eq("id", id).select("id");
  go("/app/kursiyerler", error || !data?.length ? "Silinemedi" : "Kursiyer ve tüm kayıtları kalıcı olarak silindi");
}

export async function saveDocs(f: FormData) {
  const { supabase, school } = await office();
  const id = s(f, "student_id");
  const kinds = [...DOCS, GUARDIAN_DOC].map(([k]) => k);
  const on = f.getAll("docs").map(String).filter((k) => kinds.includes(k));
  const off = kinds.filter((k) => !on.includes(k));
  const r1 = await supabase.from("documents").delete().eq("student_id", id).in("kind", off);
  const r2 = on.length
    ? await supabase.from("documents").upsert(on.map((kind) => ({ school_id: school.id, student_id: id, kind })), { onConflict: "student_id,kind", ignoreDuplicates: true })
    : { error: null };
  go(`/app/kursiyerler/${id}`, r1.error || r2.error ? "Evrak kaydedilemedi" : "Evrak listesi kaydedildi");
}

/** Bilgi sayfası bağlantısı yanlış kişiye gittiyse yenile; eskisi çalışmaz olur */
export async function renewLink(f: FormData) {
  const { supabase } = await office();
  const id = s(f, "student_id");
  const { error } = await supabase.from("student_links").update({ token: crypto.randomUUID() }).eq("student_id", id);
  go(`/app/kursiyerler/${id}`, error ? "Bağlantı yenilenemedi" : "Yeni bağlantı oluşturuldu, eskisi artık çalışmıyor");
}

// ---------- Direksiyon dersleri ----------
export async function addLesson(f: FormData) {
  const { supabase, school } = await ctx();
  const fb = back(f, "/app/takvim");
  const date = s(f, "date"), time = s(f, "time");
  if (!isDate(date) || !isTime(time)) go(fb, "Tarih ve saat seç");
  if (!s(f, "student_id") || !s(f, "instructor_id")) go(fb, "Kursiyer ve usta öğretici seç");
  const extra = s(f, "kind") === "ilave";
  const start = new Date(at(date, time)).getTime();
  const count = n(f, "count") === 2 ? 2 : 1;
  const rows = Array.from({ length: count }, (_, i) => ({
    school_id: school.id, student_id: s(f, "student_id"), instructor_id: s(f, "instructor_id"), vehicle_id: s(f, "vehicle_id") || null,
    starts_at: new Date(start + i * 3600_000).toISOString(), kind: extra ? "ilave" : "egitim",
    price: extra ? Number(school.extra_price) : 0, night: f.get("night") === "on",
  }));
  const { error } = await supabase.from("lessons").insert(rows);
  go(fb, error ? lessonError(error) : count === 2 ? "Art arda 2 ders eklendi" : "Ders eklendi");
}

export async function planLessons(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "student_id");
  const fb = `/app/kursiyerler/${id}`;
  const days = f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
  if (!days.length || !isTime(s(f, "time"))) go(fb, "En az bir gün ve saat seç");
  if (!s(f, "instructor_id")) go(fb, "Usta öğretici seç");
  const { data, error } = await supabase.rpc("plan_lessons", {
    p_student: id, p_instructor: s(f, "instructor_id"), p_vehicle: s(f, "vehicle_id") || null, p_days: days, p_time: s(f, "time"),
    p_per_day: n(f, "per_day") === 1 ? 1 : 2, p_count: Math.round(n(f, "count")),
    p_from: isDate(s(f, "from")) ? s(f, "from") : today(), p_night: f.get("night") === "on",
  });
  if (error) go(fb, lessonError(error));
  const r = data as { made: number; skipped: string[]; last: string | null };
  const sk = r.skipped.length ? ` Dolu olduğu için atlanan günler: ${r.skipped.map((d) => fdate(d)).join(", ")}.` : "";
  go(fb, r.made ? `${r.made} ders takvime işlendi, son ders ${fdate(r.last)}.${sk}` : `Hiç ders yerleştirilemedi.${sk}`);
}

const LESSON_MSG: Record<string, string> = {
  planli: "Ders yeniden planlı", geldi: "Ders yapıldı olarak işaretlendi", gelmedi: "Kursiyer gelmedi olarak işaretlendi", iptal: "Ders iptal edildi, saat boşaldı",
};
export async function setLesson(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "status");
  const fb = back(f, "/app");
  if (!LESSON_MSG[st]) go(fb, "Geçersiz durum");
  const { error } = await supabase.from("lessons").update({ status: st }).eq("id", s(f, "id"));
  go(fb, error ? lessonError(error) : LESSON_MSG[st]);
}

export async function editLesson(f: FormData) {
  const { supabase, school } = await ctx();
  const fb = back(f, "/app/takvim");
  const date = s(f, "date"), time = s(f, "time");
  if (!isDate(date) || !isTime(time)) go(fb, "Tarih ve saat seç");
  const extra = s(f, "kind") === "ilave";
  const { error } = await supabase.from("lessons").update({
    instructor_id: s(f, "instructor_id"), vehicle_id: s(f, "vehicle_id") || null, starts_at: new Date(at(date, time)).toISOString(),
    kind: extra ? "ilave" : "egitim", price: extra ? (s(f, "price") !== "" && n(f, "price") > 0 ? n(f, "price") : Number(school.extra_price)) : 0,
    night: f.get("night") === "on", note: s(f, "note") || null,
  }).eq("id", s(f, "id"));
  go(fb, error ? lessonError(error) : "Ders güncellendi");
}

export async function deleteLesson(f: FormData) {
  const { supabase } = await office();
  const { error } = await supabase.from("lessons").delete().eq("id", s(f, "id"));
  go(back(f, "/app/takvim"), error ? "Silinemedi" : "Ders silindi");
}

// ---------- Sınavlar ----------
export async function addExams(f: FormData) {
  const { supabase, school } = await office();
  const fb = back(f, "/app/sinavlar");
  const kind = s(f, "kind"), date = s(f, "date");
  const ids = [...new Set(f.getAll("students").map(String))].filter(Boolean);
  if (!(kind in EXAM) || !isDate(date)) go(fb, "Sınav türü ve tarih seç");
  if (!ids.length) go(fb, "En az bir kursiyer seç");
  let ok = 0, dup = 0;
  for (const student_id of ids) {
    const { error } = await supabase.from("exams").insert({
      school_id: school.id, student_id, kind, date, time: isTime(s(f, "time")) ? s(f, "time") : null, place: s(f, "place").slice(0, 120) || null,
    });
    if (!error) ok++;
    else if (error.code === "23505") dup++;
  }
  const failed = ids.length - ok - dup;
  go(fb, [ok && `${ok} kursiyer sınava yazıldı`, dup && `${dup} kursiyerin zaten bekleyen sınavı var`, failed && `${failed} kayıt eklenemedi`].filter(Boolean).join(" · "));
}

export async function setExam(f: FormData) {
  const { supabase } = await office();
  const fb = back(f, "/app/sinavlar");
  const result = s(f, "result");
  if (!(result in RESULT)) go(fb, "Geçersiz sonuç");
  const { data: e, error } = await supabase.from("exams").update({ result }).eq("id", s(f, "id")).select("kind,student_id").maybeSingle();
  if (error || !e) go(fb, error?.code === "23505" ? "Kursiyerin bu türde bekleyen başka bir sınavı var" : "Sonuç kaydedilemedi");
  if (e.kind === "direksiyon" && result === "gecti") {
    const { error: e2 } = await supabase.from("students").update({ status: "mezun" }).eq("id", e.student_id).eq("status", "aktif");
    go(fb, e2 ? "Sonuç kaydedildi ama kursiyer mezun yapılamadı" : "Tebrikler! Kursiyer direksiyon sınavını geçti ve mezun oldu");
  }
  go(fb, `Sonuç: ${RESULT[result][0]}`);
}

export async function deleteExam(f: FormData) {
  const { supabase } = await office();
  const { error } = await supabase.from("exams").delete().eq("id", s(f, "id"));
  go(back(f, "/app/sinavlar"), error ? "Silinemedi" : "Sınav kaydı silindi");
}

// ---------- Taksitler ve ödemeler ----------
export async function createPlan(f: FormData) {
  const { supabase, school } = await office();
  const student_id = s(f, "student_id");
  const fb = `/app/kursiyerler/${student_id}`;
  const total = Math.round(n(f, "total") * 100), down = Math.round(n(f, "down") * 100), count = Math.round(n(f, "count")), first = s(f, "first");
  const rest = total - down;
  if (!(total > 0) || down < 0 || rest < 0 || count < 0 || count > 24 || (rest > 0 && (count < 1 || !isDate(first)))) {
    go(fb, "Toplam tutar, peşinat, taksit sayısı (1-24) ve ilk taksit tarihini kontrol et");
  }
  const base = { school_id: school.id, student_id };
  const rows: { school_id: string; student_id: string; due_date: string; amount: number; note: string }[] = [];
  if (down > 0) rows.push({ ...base, due_date: today(), amount: down / 100, note: "Peşinat" });
  if (rest > 0) {
    // Tam liraya yuvarla, artan tutarı son taksite ekle
    const each = Math.floor(rest / count / 100) * 100;
    for (let i = 0; i < count; i++) {
      const kurus = i === count - 1 ? rest - each * (count - 1) : each;
      rows.push({ ...base, due_date: addMonths(first, i), amount: kurus / 100, note: `${i + 1}. taksit` });
    }
  }
  const { error } = await supabase.from("installments").insert(rows);
  go(fb, error ? "Taksit planı oluşturulamadı" : `Plan oluşturuldu: ${down > 0 ? "peşinat + " : ""}${rest > 0 ? count : 0} taksit`);
}

export async function addInstallment(f: FormData) {
  const { supabase, school } = await office();
  const student_id = s(f, "student_id");
  const fb = `/app/kursiyerler/${student_id}`;
  if (!(n(f, "amount") > 0) || !isDate(s(f, "due_date"))) go(fb, "Tutar ve tarih gir");
  const { error } = await supabase.from("installments").insert({
    school_id: school.id, student_id, amount: n(f, "amount"), due_date: s(f, "due_date"), note: s(f, "note").slice(0, 120) || "Ek ücret",
  });
  go(fb, error ? "Eklenemedi" : "Borç eklendi");
}

export async function deleteInstallment(f: FormData) {
  const { supabase } = await office();
  const { error } = await supabase.from("installments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/odemeler"), error ? "Silinemedi" : "Taksit silindi");
}

export async function addPayment(f: FormData) {
  const { supabase, school } = await office();
  const fb = back(f, "/app/odemeler");
  if (!(n(f, "amount") > 0)) go(fb, "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    school_id: school.id, student_id: s(f, "student_id"), amount: n(f, "amount"),
    method: METHODS.includes(s(f, "method")) ? s(f, "method") : "Nakit", date: isDate(s(f, "date")) ? s(f, "date") : today(),
  });
  go(fb, error ? "Ödeme kaydedilemedi" : "Ödeme kaydedildi");
}

export async function deletePayment(f: FormData) {
  const { supabase } = await office();
  const { error } = await supabase.from("payments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/odemeler"), error ? "Silinemedi" : "Ödeme silindi");
}

// ---------- Tanımlar: paket, usta öğretici, araç ----------
export async function savePackage(f: FormData) {
  const { supabase, school } = await office();
  const row = {
    name: s(f, "name"), license: s(f, "license") || "B", drive_hours: Math.round(n(f, "drive_hours")), price: n(f, "price"),
    online: f.get("online") === "on", active: f.get("active") === "on",
  };
  const id = s(f, "id");
  const { error } = id
    ? await supabase.from("packages").update(row).eq("id", id)
    : await supabase.from("packages").insert({ ...row, active: true, school_id: school.id, sort: 99 });
  go("/app/tanimlar", error ? "Paket kaydedilemedi, alanları kontrol et" : "Paket kaydedildi");
}

export async function saveInstructor(f: FormData) {
  const { supabase, school } = await office();
  const row = { name: s(f, "name"), phone: s(f, "phone") || null, vehicle_id: s(f, "vehicle_id") || null, active: f.get("active") === "on" };
  const id = s(f, "id");
  const { error } = id
    ? await supabase.from("instructors").update(row).eq("id", id)
    : await supabase.from("instructors").insert({ ...row, active: true, school_id: school.id });
  go("/app/tanimlar", error ? "Usta öğretici kaydedilemedi" : "Usta öğretici kaydedildi");
}

export async function saveVehicle(f: FormData) {
  const { supabase, school } = await office();
  const row = {
    plate: s(f, "plate").toLocaleUpperCase("tr-TR").replace(/\s+/g, " "), model: s(f, "model") || null, gearbox: s(f, "gearbox") === "otomatik" ? "otomatik" : "manuel",
    inspection_until: isDate(s(f, "inspection_until")) ? s(f, "inspection_until") : null,
    insurance_until: isDate(s(f, "insurance_until")) ? s(f, "insurance_until") : null,
    active: f.get("active") === "on",
  };
  const id = s(f, "id");
  const { error } = id
    ? await supabase.from("vehicles").update(row).eq("id", id)
    : await supabase.from("vehicles").insert({ ...row, active: true, school_id: school.id });
  go("/app/tanimlar", error ? (error.code === "23505" ? "Bu plaka zaten kayıtlı" : "Araç kaydedilemedi") : "Araç kaydedildi");
}

// ---------- Ayarlar ----------
export async function updateSettings(f: FormData) {
  const { supabase, school, owner } = await requireSchool();
  if (!owner) go("/app/ayarlar", "Ayarları yalnızca kurs sahibi değiştirebilir");
  const from = n(f, "open_from"), to = n(f, "open_to");
  if (!(from >= 7 && to <= 23 && to > from)) go("/app/ayarlar", "Başlangıç ve bitiş saatlerini kontrol et (07:00-23:00)");
  const { error } = await supabase.rpc("update_school", {
    p_id: school.id, p_name: s(f, "name") || school.name, p_city: s(f, "city"), p_phone: s(f, "phone"),
    p_days: f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6), p_from: from, p_to: to,
    p_extra: Math.max(0, n(f, "extra_price")), p_booking: f.get("booking") === "on",
  });
  go("/app/ayarlar", error ? "Kaydedilemedi" : "Ayarlar kaydedildi");
}
