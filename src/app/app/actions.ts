"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStudio, access } from "@/lib/studio";
import { addDays, isDate, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(f.get(k) ?? 0);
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
  const c = await requireStudio();
  if (!access(c.studio).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}

export async function addMember(f: FormData) {
  const { supabase, studio } = await ctx();
  const name = s(f, "name");
  if (!name) go("/app/uyeler", "Ad soyad gerekli");
  const { error } = await supabase.from("members").insert({ studio_id: studio.id, name, phone: s(f, "phone"), note: s(f, "note") });
  go(back(f, "/app/uyeler"), error ? "Üye eklenemedi" : "Üye eklendi");
}

export async function updateMember(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id");
  const { error } = await supabase.from("members").update({ name: s(f, "name"), phone: s(f, "phone"), note: s(f, "note") }).eq("id", id);
  go(`/app/uyeler/${id}`, error ? "Kaydedilemedi" : "Kaydedildi");
}

export async function deleteMember(f: FormData) {
  const { supabase } = await ctx();
  const { error } = await supabase.from("members").delete().eq("id", s(f, "id"));
  go("/app/uyeler", error ? "Silinemedi" : "Üye silindi");
}

export async function addPlan(f: FormData) {
  const { supabase, studio } = await ctx();
  const { error } = await supabase.from("plans").insert({
    studio_id: studio.id, name: s(f, "name"), credits: n(f, "credits"), days: n(f, "days"), price: n(f, "price"),
  });
  go("/app/paketler", error ? "Paket eklenemedi, alanları kontrol et" : "Paket eklendi");
}

export async function archivePlan(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("plans").update({ active: false }).eq("id", s(f, "id"));
  go("/app/paketler", "Paket satıştan kaldırıldı");
}

export async function sellPlan(f: FormData) {
  const { supabase, studio } = await ctx();
  const memberId = s(f, "member_id");
  const { data: plan } = await supabase.from("plans").select("*").eq("id", s(f, "plan_id")).single();
  const start = isDate(s(f, "start")) ? s(f, "start") : today();
  if (!plan || !memberId) go(back(f, "/app/uyeler"), "Üye ve paket seç");
  const { data: ms, error } = await supabase.from("memberships").insert({
    studio_id: studio.id, member_id: memberId, plan_id: plan.id, name: plan.name, credits: plan.credits,
    price: plan.price, start_date: start, end_date: addDays(start, plan.days - 1),
  }).select("id").single();
  if (error || !ms) go(back(f, "/app/uyeler"), "Paket satılamadı");
  const amount = n(f, "amount");
  if (amount > 0) {
    await supabase.from("payments").insert({ studio_id: studio.id, member_id: memberId, membership_id: ms.id, amount, method: s(f, "method") || "Kart", date: today() });
  }
  go(back(f, "/app/uyeler"), "Paket satıldı");
}

export async function addPayment(f: FormData) {
  const { supabase, studio } = await ctx();
  const amount = n(f, "amount");
  if (!(amount > 0)) go(back(f, "/app/odemeler"), "Tutar girmelisin");
  const { error } = await supabase.from("payments").insert({
    studio_id: studio.id, member_id: s(f, "member_id"), membership_id: s(f, "membership_id") || null,
    amount, method: s(f, "method") || "Kart", date: isDate(s(f, "date")) ? s(f, "date") : today(),
  });
  go(back(f, "/app/odemeler"), error ? "Ödeme kaydedilemedi" : "Ödeme kaydedildi");
}

export async function deletePayment(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("payments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/odemeler"), "Ödeme silindi");
}

export async function addClass(f: FormData) {
  const { supabase, studio } = await ctx();
  const { error } = await supabase.from("classes").insert({
    studio_id: studio.id, title: s(f, "title"), coach: s(f, "coach"), day: n(f, "day"), start_time: s(f, "time"), cap: n(f, "cap"),
  });
  go(back(f, "/app/program"), error ? "Ders eklenemedi, alanları kontrol et" : "Ders programa eklendi");
}

export async function archiveClass(f: FormData) {
  const { supabase } = await ctx();
  await supabase.from("classes").update({ active: false }).eq("id", s(f, "id"));
  go("/app/program", "Ders programdan kaldırıldı");
}

const BOOK_MSG: Record<string, string> = {
  ok: "Derse yazıldı",
  bekleme: "Ders dolu, bekleme listesine alındı",
  zaten: "Bu üye zaten kayıtlı",
  paket_yok: "Üyenin bu tarih için geçerli paketi yok. Önce paket sat.",
};

export async function book(f: FormData) {
  const { supabase } = await ctx();
  const { data, error } = await supabase.rpc("book_class", { p_class: s(f, "class_id"), p_date: s(f, "date"), p_member: s(f, "member_id") });
  go(back(f, "/app/program"), error ? "Kayıt yapılamadı" : BOOK_MSG[String(data)] || "Tamam");
}

const CANCEL_MSG: Record<string, string> = {
  iptal: "İptal edildi, ders hakkı iade edildi",
  iptal_ve_terfi: "İptal edildi; bekleme listesindeki ilk üye derse alındı",
  cikarildi: "Bekleme listesinden çıkarıldı",
};

export async function cancelBooking(f: FormData) {
  const { supabase } = await ctx();
  const { data, error } = await supabase.rpc("cancel_booking", { p_booking: s(f, "id") });
  go(back(f, "/app/program"), error ? "İptal edilemedi" : CANCEL_MSG[String(data)] || "Tamam");
}

export async function renameStudio(f: FormData) {
  const { supabase, studio } = await requireStudio();
  await supabase.rpc("rename_studio", { p_id: studio.id, p_name: s(f, "name") });
  go("/app/ayarlar", "Stüdyo adı güncellendi");
}
