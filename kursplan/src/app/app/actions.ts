"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCenter, access, KINDS } from "@/lib/center";
import { ATTEND, addMonths, dayOfMonth, isDate, isTime, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(String(f.get(k) ?? "0").replace(",", ".")) || 0;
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
  const c = await requireCenter();
  if (!access(c.center).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}

const studentFields = (f: FormData) => ({
  name: s(f, "name"),
  grade: s(f, "grade") || null,
  school: s(f, "school") || null,
  birth_date: isDate(s(f, "birth_date")) ? s(f, "birth_date") : null,
  phone: s(f, "phone") || null,
  email: s(f, "email") || null,
  parent_name: s(f, "parent_name") || null,
  parent_phone: s(f, "parent_phone") || null,
  note: s(f, "note") || null,
});

// ---------- Öğrenciler ----------
export async function addStudent(f: FormData) {
  const { supabase, center } = await ctx();
  const fb = back(f, "/app/ogrenciler");
  const row = studentFields(f);
  if (row.name.length < 2) go(fb, "Öğrenci adı gerekli");
  if (f.get("consent") !== "on") go(fb, "Veliyi aydınlattığını ve onayını aldığını işaretle");
  const { data, error } = await supabase.from("students").insert({
    ...row, center_id: center.id, consent_at: new Date().toISOString(),
  }).select("id").single();
  if (error || !data) go(fb, "Öğrenci eklenemedi");
  const gid = s(f, "group_id");
  if (gid) {
    const { data: g } = await supabase.from("groups").select("monthly_fee").eq("id", gid).maybeSingle();
    const { error: e2 } = await supabase.from("enrollments").insert({
      center_id: center.id, student_id: data.id, group_id: gid, monthly_fee: g?.monthly_fee ?? 0, status: "aktif",
    });
    if (e2) go(`/app/ogrenciler/${data.id}`, e2.message.includes("kontenjan") ? "Öğrenci eklendi ama grup dolu" : "Öğrenci eklendi ama gruba yazılamadı");
  }
  go(`/app/ogrenciler/${data.id}`, "Öğrenci eklendi");
}

export async function updateStudent(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const row = studentFields(f);
  if (row.name.length < 2) go(`/app/ogrenciler/${id}`, "Öğrenci adı gerekli");
  const { error } = await supabase.from("students").update(row).eq("id", id);
  go(`/app/ogrenciler/${id}`, error ? "Kaydedilemedi" : "Kaydedildi");
}

export async function setStudentStatus(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const st = s(f, "status");
  if (!["aday", "aktif", "ayrildi"].includes(st)) go(`/app/ogrenciler/${id}`, "Geçersiz durum");
  await supabase.from("students").update({ status: st }).eq("id", id);
  if (st === "ayrildi") await supabase.from("enrollments").update({ status: "ayrildi" }).eq("student_id", id).neq("status", "ayrildi");
  go(`/app/ogrenciler/${id}`, st === "ayrildi" ? "Öğrenci ayrıldı olarak işaretlendi, gruplardan çıkarıldı" : "Durum güncellendi");
}

/** KVKK silme talebi: deneme süresi dolmuş olsa bile yapılabilir */
export async function deleteStudent(f: FormData) {
  const { supabase } = await requireCenter();
  if (s(f, "confirm") !== "SİL") go(`/app/ogrenciler/${s(f, "id")}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { error } = await supabase.from("students").delete().eq("id", s(f, "id"));
  go("/app/ogrenciler", error ? "Silinemedi" : "Öğrenci ve tüm kayıtları kalıcı olarak silindi");
}

// ---------- Gruplar ----------
function groupFields(f: FormData) {
  const days = f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
  return {
    name: s(f, "name"), subject: s(f, "subject") || null, teacher: s(f, "teacher") || null, days,
    start_time: s(f, "start_time"), end_time: s(f, "end_time"),
    capacity: Math.round(n(f, "capacity")) || 1, monthly_fee: n(f, "monthly_fee"), online: f.get("online") === "on",
  };
}

export async function addGroup(f: FormData) {
  const { supabase, center } = await ctx();
  const g = groupFields(f);
  if (!g.name) go("/app/gruplar", "Grup adı gerekli");
  if (!isTime(g.start_time) || !isTime(g.end_time) || g.end_time <= g.start_time) go("/app/gruplar", "Ders saatlerini kontrol et");
  const { data, error } = await supabase.from("groups").insert({ ...g, center_id: center.id }).select("id").single();
  if (error || !data) go("/app/gruplar", "Grup eklenemedi, alanları kontrol et");
  go(`/app/gruplar/${data.id}`, "Grup oluşturuldu");
}

export async function updateGroup(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const g = groupFields(f);
  if (!g.name || !isTime(g.start_time) || !isTime(g.end_time) || g.end_time <= g.start_time) go(`/app/gruplar/${id}`, "Ad ve ders saatlerini kontrol et");
  const { count } = await supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("group_id", id).in("status", ["talep", "aktif"]);
  if ((count ?? 0) > g.capacity) go(`/app/gruplar/${id}`, `Kontenjan, kayıtlı öğrenci sayısından (${count}) az olamaz`);
  const { error } = await supabase.from("groups").update({ ...g, active: f.get("active") === "on" }).eq("id", id);
  go(`/app/gruplar/${id}`, error ? "Kaydedilemedi" : "Grup güncellendi");
}

// ---------- Kayıtlar ----------
export async function enroll(f: FormData) {
  const { supabase, center } = await ctx();
  const fb = back(f, "/app/gruplar");
  const gid = s(f, "group_id"), sid = s(f, "student_id");
  if (!gid || !sid) go(fb, "Öğrenci ve grup seç");
  const { data: g } = await supabase.from("groups").select("monthly_fee").eq("id", gid).maybeSingle();
  if (!g) go(fb, "Grup bulunamadı");
  const fee = s(f, "monthly_fee") !== "" ? n(f, "monthly_fee") : Number(g.monthly_fee);
  const { data: old } = await supabase.from("enrollments").select("id").eq("group_id", gid).eq("student_id", sid).maybeSingle();
  const { error } = old
    ? await supabase.from("enrollments").update({ status: "aktif", monthly_fee: fee, start_date: today() }).eq("id", old.id)
    : await supabase.from("enrollments").insert({ center_id: center.id, student_id: sid, group_id: gid, monthly_fee: fee, status: "aktif" });
  if (!error) await supabase.from("students").update({ status: "aktif" }).eq("id", sid).neq("status", "aktif");
  go(fb, error ? (error.message.includes("kontenjan") ? "Grubun kontenjanı dolu" : "Kayıt yapılamadı") : "Öğrenci gruba kaydedildi");
}

export async function setEnrollment(f: FormData) {
  const { supabase } = await ctx();
  const fb = back(f, "/app");
  const id = s(f, "id"), st = s(f, "status");
  if (st === "sil") {
    await supabase.from("enrollments").delete().eq("id", id);
    go(fb, "Ön kayıt talebi reddedildi");
  }
  if (st !== "aktif" && st !== "ayrildi") go(fb, "Geçersiz durum");
  const { data: e, error } = await supabase.from("enrollments").update({ status: st, ...(st === "aktif" ? { start_date: today() } : {}) })
    .eq("id", id).select("student_id").maybeSingle();
  if (error) go(fb, error.message.includes("kontenjan") ? "Grubun kontenjanı dolu" : "Güncellenemedi");
  if (st === "aktif" && e) await supabase.from("students").update({ status: "aktif" }).eq("id", e.student_id);
  go(fb, st === "aktif" ? "Kayıt onaylandı" : "Öğrenci gruptan çıkarıldı");
}

export async function setEnrollmentFee(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("enrollments").update({ monthly_fee: n(f, "monthly_fee") }).eq("id", s(f, "id"));
  go(back(f, "/app"), error ? "Kaydedilemedi" : "Aylık ücret güncellendi");
}

// ---------- Yoklama ve ders defteri ----------
export async function saveAttendance(f: FormData) {
  const { supabase, center } = await ctx();
  const gid = s(f, "group_id"), date = s(f, "date");
  const fb = back(f, `/app/gruplar/${gid}`);
  if (!isDate(date)) go(fb, "Tarih seç");
  if (date > today()) go(fb, "İleri tarihli yoklama alınamaz");
  const ids = f.getAll("student").map(String);
  const rows = ids.map((sid) => ({ sid, st: s(f, "st_" + sid) }));
  const set = rows.filter((r) => r.st in ATTEND).map((r) => ({ center_id: center.id, group_id: gid, student_id: r.sid, date, status: r.st }));
  const clear = rows.filter((r) => !(r.st in ATTEND)).map((r) => r.sid);
  if (set.length) {
    const { error } = await supabase.from("attendance").upsert(set, { onConflict: "group_id,student_id,date" });
    if (error) go(fb, "Yoklama kaydedilemedi");
  }
  if (clear.length) await supabase.from("attendance").delete().eq("group_id", gid).eq("date", date).in("student_id", clear);
  const topic = s(f, "topic"), homework = s(f, "homework");
  if (topic || homework) {
    await supabase.from("lesson_logs").upsert(
      { center_id: center.id, group_id: gid, date, topic: topic || null, homework: homework || null },
      { onConflict: "group_id,date" },
    );
  } else {
    await supabase.from("lesson_logs").delete().eq("group_id", gid).eq("date", date);
  }
  go(fb, "Yoklama kaydedildi");
}

// ---------- Taksitler ve ödemeler ----------
export async function createPlan(f: FormData) {
  const { supabase, center } = await ctx();
  const sid = s(f, "student_id");
  const fb = back(f, `/app/ogrenciler/${sid}`);
  const amount = n(f, "amount"), count = Math.round(n(f, "count")), day = Math.round(n(f, "day"));
  const first = s(f, "first");
  if (!(amount > 0) || count < 1 || count > 24 || day < 1 || day > 31 || !/^\d{4}-\d{2}$/.test(first)) {
    go(fb, "Tutar, taksit sayısı (1-24), ödeme günü ve ilk ayı kontrol et");
  }
  const note = s(f, "note") || "Aylık ücret";
  const rows = Array.from({ length: count }, (_, i) => ({
    center_id: center.id, student_id: sid, amount, due_date: dayOfMonth(addMonths(first, i), day), note,
  }));
  const { error } = await supabase.from("installments").insert(rows);
  go(fb, error ? "Taksitler oluşturulamadı" : `${count} taksit oluşturuldu`);
}

export async function deleteInstallment(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("installments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/odemeler"), "Taksit silindi");
}

export async function addPayment(f: FormData) {
  const { supabase, center } = await ctx();
  const amount = n(f, "amount");
  if (!(amount > 0)) go(back(f, "/app/odemeler"), "Tutar girmelisin");
  const method = ["Kart", "Nakit", "Havale"].includes(s(f, "method")) ? s(f, "method") : "Nakit";
  const { error } = await supabase.from("payments").insert({
    center_id: center.id, student_id: s(f, "student_id"), amount, method,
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
  const { supabase, center, role } = await requireCenter();
  if (role !== "owner") go("/app/ayarlar", "Ayarları yalnızca hesap sahibi değiştirebilir");
  const kind = s(f, "kind");
  const { error } = await supabase.rpc("update_center", {
    p_id: center.id, p_name: s(f, "name") || center.name, p_kind: kind in KINDS ? kind : center.kind,
    p_phone: s(f, "phone"), p_city: s(f, "city"), p_booking: f.get("booking") === "on",
  });
  go("/app/ayarlar", error ? "Kaydedilemedi" : "Ayarlar kaydedildi");
}
