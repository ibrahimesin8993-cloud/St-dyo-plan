export const SHORT_DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
export const TZ = "Europe/Istanbul";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (s: string) => {
  const [a, b, c] = s.split("-").map(Number);
  return new Date(Date.UTC(a, b - 1, c));
};

/** İstanbul saatine göre bugünün tarihi (YYYY-MM-DD) */
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export function addDays(s: string, n: number): string {
  const d = parse(s);
  d.setUTCDate(d.getUTCDate() + n);
  return ymd(d);
}
/** 0 = Pazartesi */
export function weekday(s: string): number {
  return (parse(s).getUTCDay() + 6) % 7;
}
export function isDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parse(s).getTime()) && ymd(parse(s)) === s;
}
export function isTime(s: unknown): s is string {
  return typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}
/** ISO zaman damgası → İstanbul tarih (YYYY-MM-DD) */
export function localDate(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}
/** ISO zaman damgası → "12 Haz 14:05" (İstanbul) */
export function stamp(iso: string): string {
  return new Date(iso).toLocaleString("tr-TR", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
export function fdate(s?: string | null, long = false): string {
  if (!s) return "";
  return parse(s.slice(0, 10)).toLocaleDateString("tr-TR", long ? { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" });
}
export function tl(n: number | string | null | undefined): string {
  const v = Math.round((Number(n) || 0) * 100) / 100, d = Number.isInteger(v) ? 0 : 2; // kuruş yalnızca varsa yazılır
  return new Intl.NumberFormat("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v) + "\u00a0₺";
}
/** Tarih + saat (İstanbul) → veritabanına yazılacak zaman damgası. Türkiye yıl boyu UTC+3. */
export const at = (date: string, time: string) => `${date}T${time.slice(0, 5)}:00+03:00`;
/** ISO zaman damgası → "09:30" (İstanbul) */
export function hour(iso: string): string {
  return new Date(iso).toLocaleTimeString("tr-TR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}
/** "09:00–13:00" */
export const span = (iso: string, minutes: number) => `${hour(iso)}–${hour(new Date(new Date(iso).getTime() + minutes * 6e4).toISOString())}`;
/** 210 → "3 sa 30 dk" */
export const dur = (m: number) => [m >= 60 && `${Math.floor(m / 60)} sa`, m % 60 > 0 && `${m % 60} dk`].filter(Boolean).join(" ");

/** WhatsApp için telefonu 90XXXXXXXXXX biçimine çevirir */
export function waPhone(p?: string | null): string | null {
  let d = (p || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = "90" + d;
  return d.length >= 11 ? d : null;
}
export function waLink(phone: string | null | undefined, text: string): string | null {
  const p = waPhone(phone);
  return p ? `https://wa.me/${p}?text=${encodeURIComponent(text)}` : null;
}

export type Kind = "tesisat" | "klima" | "elektrik" | "tadilat";
export const KINDS: Record<Kind, string> = { tesisat: "Su tesisatı ve doğalgaz", klima: "Klima, kombi ve beyaz eşya servisi", elektrik: "Elektrik", tadilat: "Tadilat, boya ve seramik" };

export const STATUS: Record<string, [string, string]> = {
  talep: ["Onay bekliyor", "w"],
  planli: ["Planlı", ""],
  basladi: ["Ekip çalışıyor", "b"],
  bitti: ["Bitti", "g"],
  iptal: ["İptal", "r"],
};
export const QSTATUS: Record<string, [string, string]> = {
  taslak: ["Taslak", ""],
  gonderildi: ["Cevap bekliyor", "w"],
  onaylandi: ["Onaylandı", "g"],
  reddedildi: ["Reddedildi", "r"],
  suresi: ["Süresi doldu", "r"],
};
export const SOURCE: Record<string, string> = { telefon: "Telefon / WhatsApp", online: "Online talep", teklif: "Onaylanan teklif", garanti: "Garanti kapsamında" };
export const PAYKIND: Record<string, string> = { odeme: "Ödeme", iade: "İade" };
export const PRICING: Record<string, string> = { sabit: "Sabit fiyat", baslayan: "Başlayan fiyat", kesif: "Keşif" };
export const UNITS = ["adet", "metre", "m²", "takım", "kg", "litre", "torba", "paket", "iş", "saat", "gün"];
export const VATS: Record<number, string> = { 0: "Fiyatlara KDV dahil", 1: "%1 KDV eklenir", 10: "%10 KDV eklenir", 20: "%20 KDV eklenir" };
/** Hizmetin fiyat yazısı: "900 ₺", "1.500 ₺'den başlar", "Ücretsiz keşif" */
export function priceText(s: { pricing: string; price: number | string }): string {
  if (s.pricing === "kesif") return Number(s.price) > 0 ? `Keşif ${tl(s.price)}` : "Ücretsiz keşif";
  return s.pricing === "baslayan" ? `${tl(s.price)} ve üzeri` : tl(s.price);
}
/** "12 metre", "1,5 saat" */
export const amount = (qty: number | string, unit: string) => `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(Number(qty))} ${unit}`;
const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
/** Ara toplam ve genel toplam: veritabanındaki quote_totals / job_totals ile aynı kural */
export function sums(items: { qty: number | string; price: number | string }[], discount: number | string, vat: number) {
  const sub = cents(items.reduce((a, i) => a + cents(Number(i.qty) * Number(i.price)), 0)), base = Math.max(0, sub - Number(discount));
  return { sub, vat: cents((base * vat) / 100), total: cents((base * (100 + vat)) / 100) };
}
export const months = (n: number) => (n % 12 === 0 ? `${n / 12} yıl` : `${n} ay`);
/** Tarih, yılıyla birlikte: "12 Haz 2027" */
export const ydate = (s?: string | null) => (s ? `${fdate(s)} ${s.slice(0, 4)}` : "");
/** Süresi geçen teklif ayrı durum gibi gösterilir */
export const qstatus = (q: { status: string; valid_until: string }) => (q.status === "gonderildi" && q.valid_until < today() ? "suresi" : q.status);
export const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** İadeler düşülmüş toplam */
export const net = (ps: { kind: string; amount: number | string }[]) => ps.reduce((a, p) => a + (p.kind === "iade" ? -1 : 1) * Number(p.amount), 0);
export const mapLink = (district: string | null | undefined, address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([address, district].filter(Boolean).join(", "))}`;
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
