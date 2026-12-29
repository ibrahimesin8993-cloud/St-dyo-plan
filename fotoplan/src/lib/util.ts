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
/** 22 Ocak 2027 Cuma */
export function fullDate(s: string): string {
  const [d, m, w] = fdate(s, true).split(" ");
  return `${d} ${m} ${s.slice(0, 4)} ${w}`;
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

export type Kind = "dugun" | "studyo" | "aile" | "urun";
export const KINDS: Record<Kind, string> = { dugun: "Düğün ve dış çekim", studyo: "Fotoğraf stüdyosu", aile: "Bebek ve aile fotoğrafçılığı", urun: "Ürün ve kurumsal çekim" };

export const STATUS: Record<string, [string, string]> = {
  talep: ["Kapora bekliyor", "w"],
  planli: ["Kesinleşti", ""],
  cekildi: ["Çekildi", "g"],
  iptal: ["İptal", "r"],
};
/** Teslim aşamaları, sırayla */
export const STAGES: Record<string, { name: string; tag: string; client: string }> = {
  yukleme: { name: "Ayıklanacak", tag: "", client: "Fotoğraflar hazırlanıyor" },
  secim: { name: "Müşteri seçiyor", tag: "w", client: "Fotoğraf seçimi sizde" },
  duzenleme: { name: "Düzenleniyor", tag: "b", client: "Fotoğraflarınız düzenleniyor" },
  baski: { name: "Albüm ve baskıda", tag: "b", client: "Albüm ve baskılar hazırlanıyor" },
  hazir: { name: "Teslime hazır", tag: "g", client: "Teslime hazır" },
  teslim: { name: "Teslim edildi", tag: "g", client: "Teslim edildi" },
};
/** Bu çekimin geçeceği aşamalar: seçimi ya da baskısı olmayan çekim o adımı atlar */
export const stagesOf = (x: { select_limit: number; has_print: boolean }) => Object.keys(STAGES).filter((k) => (k !== "secim" || x.select_limit > 0) && (k !== "baski" || x.has_print));
export const nextStage = (x: { stage: string; select_limit: number; has_print: boolean }): string | undefined => { const l = stagesOf(x); return l[l.indexOf(x.stage) + 1]; };
export const PAYKIND: Record<string, string> = { kapora: "Kapora", odeme: "Ödeme", iade: "İade" };
export const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** Tarih, yılıyla birlikte: "12 Haz 2027" */
export const ydate = (s?: string | null) => (s ? `${fdate(s)} ${s.slice(0, 4)}` : "");
/** İadeler düşülmüş toplam */
export const net = (ps: { kind: string; amount: number | string }[]) => ps.reduce((a, p) => a + (p.kind === "iade" ? -1 : 1) * Number(p.amount), 0);
export const mapLink = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
/** Bugüne göre gün farkı: "3 gün geçti", "bugün", "5 gün kaldı" */
export function daysLeft(d: string): string {
  const n = Math.round((Date.parse(d) - Date.parse(today())) / 864e5);
  return n < 0 ? `${-n} gün geçti` : n === 0 ? "bugün" : `${n} gün kaldı`;
}
/** Seçim listesini ayırır; veritabanındaki send_selection ile aynı kural */
export const parseList = (s: string) => [...new Set(s.trim().split(/[\s,;]+/).filter(Boolean))];
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
