"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOffice, access } from "@/lib/office";
import { DEMAND, INTEREST, KIND, LISTING, OFFER, ROOMS, TYPE, VIEWING, isDate, isTime, toISO, today } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(s(f, k).replace(",", ".") || 0);
/** Boş bırakılan sayı alanı null olur */
const nn = (f: FormData, k: string) => (s(f, k) === "" ? null : n(f, k));
const int = (f: FormData, k: string) => (s(f, k) === "" ? null : Math.round(n(f, k)));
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
  if (e?.message?.includes("agent_busy")) return "Danışmanın bu saatte başka gösterimi var. Başka saat ya da danışman seç.";
  if (e?.message?.includes("listing_busy")) return "Bu portföy aynı saatte başka müşteriye gösteriliyor.";
  if (e?.code === "23505" && e.message?.includes("phone")) return "Bu telefon ofiste zaten kayıtlı. Listede göremiyorsan başka danışmanın müşterisidir; ofis yönetimine sor.";
  if (e?.message?.includes("fee_cap")) return "Hizmet bedeli yasal sınırı aşıyor: satışta toplam en çok bedelin %4'ü, kiralamada en çok bir aylık kira (KDV hariç).";
  if (e?.code === "EM002") return "Saati gelmemiş gösterim için sonuç yazılamaz";
  if (e?.code === "EM003") return "Bu portföy kapanmış ya da pasif. Önce portföyü aktif yap.";
  if (e?.code === "EM004") return "Alıcı ile mal sahibi aynı kişi olamaz";
  return fallback;
}

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü (veritabanı RLS ile de engeller) */
async function ctx() {
  const c = await requireOffice();
  if (!access(c.office).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}
async function admin() {
  const c = await ctx();
  if (!c.admin) go("/app", "Bu işlemi yalnızca ofis yönetimi yapabilir");
  return c;
}

// ---------- Portföy ----------
export async function saveListing(f: FormData) {
  const { supabase, office, admin: isAdmin, me } = await ctx();
  const id = s(f, "id"), fb = id ? `/app/portfoy/${id}` : "/app/portfoy";
  if (!Object.hasOwn(KIND, s(f, "kind")) || !Object.hasOwn(TYPE, s(f, "type"))) go(fb, "İlan türünü seç");
  const link = s(f, "link");
  if (link && !/^https?:\/\//.test(link)) go(fb, "Bağlantı https:// ile başlamalı");
  const row = {
    kind: s(f, "kind"), type: s(f, "type"), title: s(f, "title"), city: s(f, "city"), district: s(f, "district"), neighborhood: s(f, "neighborhood") || null,
    block_no: s(f, "block_no") || null, parcel_no: s(f, "parcel_no") || null, rooms: s(f, "rooms") || null, m2: int(f, "m2"), floor: s(f, "floor") || null,
    building_age: int(f, "building_age"), dues: nn(f, "dues"), price: n(f, "price"), description: s(f, "description") || null, link: link || null,
    auth_end: isDate(s(f, "auth_end")) ? s(f, "auth_end") : null, online: f.get("online") === "on",
    agent_id: isAdmin ? s(f, "agent_id") || null : me,
  };
  if (id) {
    const { data, error } = await supabase.from("listings").update(row).eq("id", id).select("id");
    go(fb, error || !data?.length ? "Kaydedilemedi, alanları kontrol et" : "Portföy kaydedildi");
  }
  const { data, error } = await supabase.from("listings").insert({ ...row, office_id: office.id }).select("id").single();
  if (error || !data) go(fb, "Portföy eklenemedi, alanları kontrol et");
  const p = s(f, "owner_id") || s(f, "address")
    ? await supabase.from("listing_private").update({ owner_id: s(f, "owner_id") || null, address: s(f, "address") || null }).eq("listing_id", data.id)
    : { error: null };
  go(`/app/portfoy/${data.id}`, p.error ? "Portföy eklendi ama mal sahibi bilgisi kaydedilemedi; aşağıdan tamamla" : "Portföy eklendi. Uyan müşteriler aşağıda.");
}

export async function savePrivate(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "listing_id"), here = `/app/portfoy/${id}`;
  const { data, error } = await supabase.from("listing_private").update({
    owner_id: s(f, "owner_id") || null, address: s(f, "address") || null, min_price: nn(f, "min_price"), note: s(f, "note") || null,
  }).eq("listing_id", id).select("listing_id");
  go(here, error || !data?.length ? "Kaydedilemedi, alanları kontrol et" : "Mal sahibi bilgileri kaydedildi");
}

export async function setListingStatus(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), st = s(f, "status"), here = `/app/portfoy/${id}`;
  if (!Object.hasOwn(LISTING, st) || st === "kapandi") go(here, "Geçersiz durum");
  const { data, error } = await supabase.from("listings").update({ status: st }).eq("id", id).select("id");
  go(here, error || !data?.length ? "Güncellenemedi" : `Durum: ${LISTING[st][0]}`);
}

export async function deleteListing(f: FormData) {
  const { supabase, owner } = await requireOffice();
  const id = s(f, "id"), here = `/app/portfoy/${id}`;
  if (!owner) go(here, "Portföyü kalıcı olarak yalnızca ofis sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(here, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("listings").delete().eq("id", id).select("id");
  if (error?.code === "23503") go(here, "Bu portföyün satış veya kiralama kaydı var, silinemez. Pasife alabilirsin.");
  if (error || !data?.length) go(here, "Silinemedi");
  go("/app/portfoy", "Portföy, gösterimleri ve gönderim kayıtlarıyla silindi");
}

// ---------- Müşteriler ----------
export async function saveCustomer(f: FormData) {
  const { supabase, office, admin: isAdmin, me } = await ctx();
  const id = s(f, "id"), fb = id ? `/app/musteriler/${id}` : "/app/musteriler";
  if (s(f, "name").length < 2) go(fb, "Müşterinin adı gerekli");
  const { data: old } = id ? await supabase.from("customers").select("consent_at").eq("id", id).maybeSingle() : { data: null };
  const row = {
    name: s(f, "name"), phone: s(f, "phone") || null, email: s(f, "email") || null, note: s(f, "note") || null,
    agent_id: isAdmin ? s(f, "agent_id") || null : me,
    consent_at: f.get("consent") === "on" ? old?.consent_at ?? new Date().toISOString() : null,
  };
  if (id) {
    const { data, error } = await supabase.from("customers").update(row).eq("id", id).select("id");
    go(fb, error || !data?.length ? why(error, "Kaydedilemedi, alanları kontrol et") : "Kaydedildi");
  }
  const { data, error } = await supabase.from("customers").insert({ ...row, office_id: office.id }).select("id").single();
  if (error || !data) go(fb, why(error, "Müşteri eklenemedi, alanları kontrol et"));
  go(`/app/musteriler/${data.id}`, "Müşteri eklendi. Ne aradığını yaz, uyan portföyler hemen çıksın.");
}

/** KVKK silme talebi: deneme süresi dolmuş olsa da çalışır, yalnızca ofis sahibi yapabilir */
export async function deleteCustomer(f: FormData) {
  const { supabase, owner } = await requireOffice();
  const id = s(f, "id"), here = `/app/musteriler/${id}`;
  if (!owner) go(here, "Müşteriyi kalıcı olarak yalnızca ofis sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(here, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("customers").delete().eq("id", id).select("id");
  if (error || !data?.length) go(here, "Silinemedi");
  go("/app/musteriler", "Müşteri ve tüm kişisel kayıtları kalıcı olarak silindi");
}

/** Kişisel sayfa bağlantısı yanlış kişiye gittiyse yenile; eskisi çalışmaz olur */
export async function renewLink(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "customer_id");
  const { data, error } = await supabase.from("customer_links").update({ token: crypto.randomUUID() }).eq("customer_id", id).select("customer_id");
  go(`/app/musteriler/${id}`, error || !data?.length ? "Bağlantı yenilenemedi" : "Yeni bağlantı oluşturuldu, eskisi artık çalışmıyor");
}

// ---------- Talepler ----------
export async function saveDemand(f: FormData) {
  const { supabase, office } = await ctx();
  const customer_id = s(f, "customer_id"), id = s(f, "id"), here = `/app/musteriler/${customer_id}`;
  if (!Object.hasOwn(KIND, s(f, "kind"))) go(here, "Satılık mı kiralık mı, seç");
  const min = nn(f, "min_price"), max = nn(f, "max_price");
  if (min !== null && max !== null && min > max) go(here, "En az fiyat, en çok fiyattan büyük olamaz");
  const row = {
    kind: s(f, "kind"), type: Object.hasOwn(TYPE, s(f, "type")) ? s(f, "type") : null,
    areas: [...new Set(s(f, "areas").split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 20),
    rooms: f.getAll("rooms").map(String).filter((r) => ROOMS.includes(r)), min_price: min, max_price: max, min_m2: int(f, "min_m2"), note: s(f, "note") || null,
  };
  const { error } = id
    ? await supabase.from("demands").update(row).eq("id", id)
    : await supabase.from("demands").insert({ ...row, office_id: office.id, customer_id });
  go(here, error ? "Talep kaydedilemedi, alanları kontrol et" : "Talep kaydedildi");
}

export async function setDemandStatus(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "status"), here = `/app/musteriler/${s(f, "customer_id")}`;
  if (!Object.hasOwn(DEMAND, st)) go(here, "Geçersiz durum");
  const { error } = await supabase.from("demands").update({ status: st }).eq("id", s(f, "id"));
  go(here, error ? "Güncellenemedi" : `Talep: ${DEMAND[st][0]}`);
}

// ---------- Gönderilen portföyler ----------
export async function markOffer(f: FormData) {
  const { supabase, office } = await ctx();
  const fb = back(f, "/app/eslesmeler");
  const { error } = await supabase.from("offers").insert({ office_id: office.id, customer_id: s(f, "customer_id"), listing_id: s(f, "listing_id") });
  go(fb, error ? (error.code === "23505" ? "Bu portföy müşteriye daha önce gönderilmiş" : "İşaretlenemedi") : "Gönderildi olarak işaretlendi. Müşteri kendi sayfasından cevap verebilir.");
}

export async function setOffer(f: FormData) {
  const { supabase } = await ctx();
  const st = s(f, "status"), fb = back(f, "/app/eslesmeler");
  if (!Object.hasOwn(OFFER, st)) go(fb, "Geçersiz durum");
  const { error } = await supabase.from("offers").update({ status: st, answered_at: new Date().toISOString() }).eq("id", s(f, "id"));
  go(fb, error ? "Güncellenemedi" : OFFER[st][0]);
}

// ---------- Gösterimler ----------
export async function saveViewing(f: FormData) {
  const { supabase, office, admin: isAdmin, me } = await ctx();
  const id = s(f, "id"), fb = back(f, id ? `/app/gosterimler/${id}` : "/app/gosterimler");
  const date = s(f, "date"), time = s(f, "time");
  if (!isDate(date) || !isTime(time)) go(fb, "Tarih ve saat seç");
  const row = { starts_at: toISO(date, time), minutes: int(f, "minutes") || 45, agent_id: isAdmin ? s(f, "agent_id") || null : me, status: "planli" };
  if (id) {
    const { data, error } = await supabase.from("viewings").update(row).eq("id", id).select("id");
    go(fb, error || !data?.length ? why(error, "Kaydedilemedi, alanları kontrol et") : "Gösterim planlandı. Müşteriye onay mesajını gönder.");
  }
  if (!s(f, "listing_id") || !s(f, "customer_id")) go(fb, "Portföy ve müşteri seç");
  const { data, error } = await supabase.from("viewings").insert({ ...row, office_id: office.id, listing_id: s(f, "listing_id"), customer_id: s(f, "customer_id") }).select("id").single();
  if (error || !data) go(fb, why(error, "Gösterim eklenemedi, alanları kontrol et"));
  go(`/app/gosterimler/${data.id}`, "Gösterim planlandı. Müşteriye onay mesajını gönder.");
}

export async function setViewingStatus(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), st = s(f, "status"), here = back(f, `/app/gosterimler/${id}`);
  if (!Object.hasOwn(VIEWING, st)) go(here, "Geçersiz durum");
  const { data, error } = await supabase.from("viewings").update({ status: st }).eq("id", id).select("id");
  go(here, error || !data?.length ? why(error, "Güncellenemedi") : `Gösterim: ${VIEWING[st][0]}`);
}

export async function saveResult(f: FormData) {
  const { supabase } = await ctx();
  const id = s(f, "id"), here = `/app/gosterimler/${id}`;
  const { data: old } = await supabase.from("viewings").select("signed_at").eq("id", id).maybeSingle();
  const { data, error } = await supabase.from("viewings").update({
    status: "yapildi", interest: Object.hasOwn(INTEREST, s(f, "interest")) ? s(f, "interest") : null, feedback: s(f, "feedback") || null,
    signed_at: f.get("signed") === "on" ? old?.signed_at ?? new Date().toISOString() : null,
  }).eq("id", id).select("id");
  go(here, error || !data?.length ? why(error, "Kaydedilemedi") : "Gösterim sonucu kaydedildi");
}

// ---------- İşlemler ve ödemeler (yalnızca yönetim) ----------
export async function addDeal(f: FormData) {
  const { supabase, office } = await admin();
  const listing_id = s(f, "listing_id"), fb = `/app/portfoy/${listing_id}`, price = n(f, "price"), agent_id = s(f, "agent_id") || null;
  if (!(price > 0)) go(fb, "Satış ya da kira bedelini gir");
  const { data: l } = await supabase.from("listings").select("kind").eq("id", listing_id).maybeSingle();
  if (!l) go("/app/portfoy", "Portföy bulunamadı");
  // Boş bırakılan bedel: ayarlardaki toplam oranın yarısı (Yönetmelik: aksi kararlaştırılmadıkça taraflar eşit öder)
  const half = Math.floor((l.kind === "satilik" ? (price * Number(office.sale_fee_pct)) / 100 : price * Number(office.rent_fee_months)) * 50) / 100;
  const { data: rate } = agent_id ? await supabase.from("agent_rates").select("rate").eq("agent_id", agent_id).maybeSingle() : { data: null };
  const { error } = await supabase.from("deals").insert({
    office_id: office.id, listing_id, customer_id: s(f, "customer_id") || null, agent_id, kind: l.kind, price,
    date: isDate(s(f, "date")) ? s(f, "date") : today(), fee_owner: nn(f, "fee_owner") ?? half, fee_buyer: nn(f, "fee_buyer") ?? half,
    agent_rate: nn(f, "agent_rate") ?? Number(rate?.rate ?? 0),
  });
  if (error) go(fb, why(error, "İşlem kaydedilemedi, alanları kontrol et"));
  const { count } = await supabase.from("viewings").select("id", { count: "exact", head: true }).eq("listing_id", listing_id).in("status", ["talep", "planli"]).gt("ends_at", new Date().toISOString());
  go("/app/islemler", "İşlem kaydedildi, portföy kapandı. Dış sitelerdeki ilanı da 3 gün içinde kaldır." + (count ? ` Bu portföyde ${count} bekleyen gösterim var: iptal edip müşterilere haber ver.` : ""));
}

export async function deleteDeal(f: FormData) {
  const { supabase } = await admin();
  const { data, error } = await supabase.from("deals").delete().eq("id", s(f, "id")).select("id");
  go("/app/islemler", error || !data?.length ? "Silinemedi" : "İşlem ve ödemeleri silindi, portföy yeniden aktif");
}

export async function addPayment(f: FormData) {
  const { supabase, office } = await admin();
  const fb = "/app/islemler", side = s(f, "side");
  if (!(n(f, "amount") > 0) || !["sahip", "alici"].includes(side)) go(fb, "Tutar ve ödeyen tarafı gir");
  const { error } = await supabase.from("payments").insert({
    office_id: office.id, deal_id: s(f, "deal_id"), side, amount: n(f, "amount"),
    method: ["Kart", "Nakit", "Havale"].includes(s(f, "method")) ? s(f, "method") : "Havale", date: isDate(s(f, "date")) ? s(f, "date") : today(),
  });
  go(fb, error ? "Ödeme kaydedilemedi" : "Ödeme kaydedildi");
}

export async function deletePayment(f: FormData) {
  const { supabase } = await admin();
  const { error } = await supabase.from("payments").delete().eq("id", s(f, "id"));
  go("/app/islemler", error ? "Silinemedi" : "Ödeme silindi");
}

// ---------- Danışmanlar ----------
export async function saveAgent(f: FormData) {
  const { supabase, office } = await admin();
  const id = s(f, "id"), fb = "/app/danismanlar", rate = n(f, "rate");
  if (!(rate >= 0 && rate <= 100)) go(fb, "Pay 0 ile 100 arasında olmalı");
  const row = { name: s(f, "name"), phone: s(f, "phone") || null };
  const r = id
    ? await supabase.from("agents").update({ ...row, active: f.get("active") === "on" }).eq("id", id).select("id").single()
    : await supabase.from("agents").insert({ ...row, office_id: office.id }).select("id").single();
  if (r.error || !r.data) go(fb, "Danışman kaydedilemedi, alanları kontrol et");
  const { error } = await supabase.from("agent_rates").update({ rate }).eq("agent_id", r.data.id);
  go(fb, error ? "Danışman kaydedildi ama pay oranı yazılamadı" : "Danışman kaydedildi");
}

// ---------- Ayarlar ----------
export async function updateSettings(f: FormData) {
  const { supabase, office, owner } = await requireOffice();
  if (!owner) go("/app/ayarlar", "Ayarları yalnızca ofis sahibi değiştirebilir");
  const { error } = await supabase.rpc("update_office", {
    p_id: office.id, p_name: s(f, "name") || office.name, p_city: s(f, "city"), p_phone: s(f, "phone"), p_license: s(f, "license_no"),
    p_sale_pct: n(f, "sale_fee_pct"), p_rent_months: n(f, "rent_fee_months"), p_booking: f.get("booking") === "on",
  });
  go("/app/ayarlar", error ? "Kaydedilemedi. Hizmet bedeli satışta en çok %4, kiralamada en çok 1 aylık kira olabilir." : "Ayarlar kaydedildi");
}
