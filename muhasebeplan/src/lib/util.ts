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

export type Kind = "mm" | "avukat" | "karma";
export const KINDS: Record<Kind, string> = { mm: "Mali müşavirlik bürosu", avukat: "Avukatlık bürosu", karma: "İkisi birden" };
export const hasTax = (k: Kind) => k !== "avukat";
export const hasLaw = (k: Kind) => k !== "mm";
export const ROLES: Record<string, string> = { owner: "Büro sahibi", uzman: "Avukat / mali müşavir", staff: "Çalışan" };

export const FILING: Record<string, [string, string]> = { bekliyor: ["Hazırlanacak", ""], hazir: ["Hazır", "w"], verildi: ["Verildi", "g"], yok: ["Verilmeyecek", ""] };
export const EVERY: Record<string, string> = { aylik: "Aylık", uc_aylik: "Üç aylık", yillik: "Yıllık" };
export const MATTERS: Record<string, string> = { dava: "Hukuk davası", is: "İş davası", aile: "Aile davası", icra: "İcra", idari: "İdari dava / vergi davası", ceza: "Ceza", arabulucu: "Arabuluculuk", danisma: "Danışmanlık" };
export const STAGES: Record<string, string> = { acik: "Devam ediyor", karar: "Karar çıktı", istinaf: "İstinafta", temyiz: "Temyizde", kapandi: "Kapandı" };
export const HEARING: Record<string, string> = { durusma: "Duruşma", kesif: "Keşif", toplanti: "Toplantı" };
export const MEETING: Record<string, [string, string]> = { talep: ["Onay bekliyor", "w"], onayli: ["Onaylı", ""], geldi: ["Görüşüldü", "g"], gelmedi: ["Gelmedi", "r"], iptal: ["İptal", "r"] };
export const CHARGE: Record<string, string> = { aylik: "Aylık ücret", ucret: "Ücret", masraf: "Masraf", devir: "Devreden borç" };
export const PAYKIND: Record<string, string> = { odeme: "Ödeme", avans: "Masraf avansı", iade: "İade" };
export const UNITS: Record<string, string> = { gun: "gün", hafta: "hafta", ay: "ay", yil: "yıl" };
export const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** Tarih, yılıyla birlikte: "12 Haz 2027" */
export const ydate = (s?: string | null) => (s ? `${fdate(s)} ${s.slice(0, 4)}` : "");
/** "Aralık 2026", "2026 4. dönem" ya da "2026 yılı" */
export function periodName(p: string, every = "aylik"): string {
  const m = Number(p.slice(5, 7)), y = p.slice(0, 4);
  return every === "yillik" ? `${y} yılı` : every === "uc_aylik" ? `${y} ${Math.ceil(m / 3)}. dönem` : `${MONTHS[m - 1]} ${y}`;
}
/** Ayı kaydırır: ("2026-12", 1) → "2027-01" */
export function addMonth(ay: string, n: number): string {
  const [y, m] = ay.split("-").map(Number), t = y * 12 + m - 1 + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}
export const isMonth = (s: unknown): s is string => typeof s === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(s);
/** İadeler düşülmüş toplam */
export const net = (ps: { kind: string; amount: number | string }[]) => ps.reduce((a, p) => a + (p.kind === "iade" ? -1 : 1) * Number(p.amount), 0);
/** Brüt ücretten tahsil edilecek tutar; veritabanındaki charges.total ile aynı kural */
export const collect = (gross: number, vat: number, withhold: number) => gross + Math.round(gross * vat) / 100 - Math.round(gross * withhold) / 100;
export const daysTo = (d: string) => Math.round((Date.parse(d) - Date.parse(today())) / 864e5);
/** Bugüne göre gün farkı: "3 gün geçti", "bugün", "yarın", "5 gün kaldı" */
export function daysLeft(d: string): string {
  const n = daysTo(d);
  return n < 0 ? `${-n} gün geçti` : n === 0 ? "bugün" : n === 1 ? "yarın" : `${n} gün kaldı`;
}
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
