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

export type Kind = "ev" | "ofis" | "bina" | "yikama";
export const KINDS: Record<Kind, string> = { ev: "Ev temizliği", ofis: "Ofis ve işyeri temizliği", bina: "Apartman ve site temizliği", yikama: "Koltuk ve halı yıkama" };

export const STATUS: Record<string, [string, string]> = {
  talep: ["Onay bekliyor", "w"],
  planli: ["Planlı", ""],
  basladi: ["Ekip çalışıyor", "b"],
  bitti: ["Bitti", "g"],
  iptal: ["İptal", "r"],
};
export const SOURCE: Record<string, string> = { telefon: "Telefon / WhatsApp", online: "Online talep", periyodik: "Periyodik iş" };
export const PAYKIND: Record<string, string> = { odeme: "Ödeme", iade: "İade" };
export const UNIT: Record<string, string> = { is: "iş başı", m2: "m²", adet: "adet" };
export const LONG_DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
export const EVERY: Record<number, string> = { 1: "her hafta", 2: "2 haftada bir", 3: "3 haftada bir", 4: "4 haftada bir", 8: "8 haftada bir" };
/** "2 haftada bir Sal, Cum · 09:00" */
export const rule = (p: { every_weeks: number; weekdays: number[]; time: string }) => `${EVERY[p.every_weeks] ?? `${p.every_weeks} haftada bir`} ${p.weekdays.map((d) => SHORT_DAYS[d - 1]).join(", ")} · ${p.time.slice(0, 5)}`;
/** Miktar: "120 m²", "3 adet"; iş başı hizmette boş */
export const amount = (qty: number | string, unit?: string | null) => (unit && unit !== "is" ? `${new Intl.NumberFormat("tr-TR").format(Number(qty))} ${UNIT[unit]}` : "");
export const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** İadeler düşülmüş toplam */
export const net = (ps: { kind: string; amount: number | string }[]) => ps.reduce((a, p) => a + (p.kind === "iade" ? -1 : 1) * Number(p.amount), 0);
export const mapLink = (district: string | null | undefined, address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([address, district].filter(Boolean).join(", "))}`;
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Fiyat ve süre: veritabanındaki quote() ile aynı kural */
export function quote(s: { unit: string; price: number | string; min_price: number | string; minutes: number; unit_minutes: number | string }, qty: number) {
  if (s.unit === "is") return { price: Number(s.price), minutes: s.minutes };
  return { price: Math.max(Math.round(Number(s.price) * qty), Number(s.min_price)), minutes: Math.min(720, Math.max(15, Math.ceil((s.minutes + Number(s.unit_minutes) * qty) / 30) * 30)) };
}
