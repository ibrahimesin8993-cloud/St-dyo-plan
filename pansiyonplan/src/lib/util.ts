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
  return new Intl.NumberFormat("tr-TR").format(Math.round(Number(n) || 0)) + "\u00a0₺";
}
/** İki tarih arasındaki gece sayısı */
export function nights(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
}
/** "12 Haz – 15 Haz · 3 gece" */
export function stay(a: string, b: string): string {
  return `${fdate(a)} – ${fdate(b)} · ${nights(a, b)} gece`;
}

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

export type Kind = "pansiyon" | "butik_otel" | "bungalov" | "apart" | "kamp";
export const KINDS: Record<Kind, string> = { pansiyon: "Pansiyon", butik_otel: "Butik otel", bungalov: "Bungalov", apart: "Apart / günlük ev", kamp: "Kamp / glamping" };

export const STATUS: Record<string, [string, string]> = {
  talep: ["Kapora / onay bekliyor", "w"],
  onayli: ["Gelecek", ""],
  iceride: ["İçeride", "g"],
  cikti: ["Çıktı", ""],
  gelmedi: ["Gelmedi", "r"],
  iptal: ["İptal", "r"],
  kapali: ["Oda kapalı", ""],
};
export const SOURCE: Record<string, string> = { telefon: "Telefon / WhatsApp", kapida: "Kapıdan", online: "Kendi sayfandan", booking: "Booking.com", airbnb: "Airbnb", diger: "Diğer" };
export const PAYKIND: Record<string, string> = { kapora: "Kapora", odeme: "Ödeme", iade: "İade" };
export const DOC: Record<string, string> = { tckn: "T.C. kimlik no", pasaport: "Pasaport", diger: "Diğer belge" };
/** Odayı dolu tutan durumlar */
export const LIVE = ["talep", "onayli", "iceride", "kapali"];
export const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** İadeler düşülmüş toplam */
export const net = (ps: { kind: string; amount: number | string }[]) => ps.reduce((a, p) => a + (p.kind === "iade" ? -1 : 1) * Number(p.amount), 0);
/** "2 yetişkin, 1 çocuk" */
export const people = (r: { adults: number; children: number }) => `${r.adults} yetişkin${r.children ? `, ${r.children} çocuk` : ""}`;
