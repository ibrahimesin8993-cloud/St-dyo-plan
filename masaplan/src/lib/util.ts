export const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
export const SHORT_DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
export const TZ = "Europe/Istanbul";
/** Türkiye 2016'dan beri yaz saati uygulamıyor: sabit UTC+3 */
export const OFFSET = "+03:00";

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
/** Yerel tarih + saat → ISO zaman damgası */
export function at(date: string, time: string): string {
  return `${date}T${time.slice(0, 5)}:00${OFFSET}`;
}
/** ISO zaman damgası → İstanbul tarih (YYYY-MM-DD) */
export function localDate(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}
/** ISO zaman damgası → İstanbul saat (SS:DD) */
export function localTime(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
export function fdate(s?: string | null, long = false): string {
  if (!s) return "";
  return parse(s.slice(0, 10)).toLocaleDateString("tr-TR", long ? { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" });
}
export function tl(n: number | string | null | undefined): string {
  return new Intl.NumberFormat("tr-TR").format(Math.round(Number(n) || 0)) + "\u00a0₺";
}
export function minutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
/** Dakika → "SS:DD". 24:00'ü geçerse ertesi günün saati yazılır (1500 → 01:00) */
export function clock(n: number): string {
  return `${pad(Math.floor(n / 60) % 24)}:${pad(n % 60)}`;
}
/** Servis günü: gece 02:00'ye kadar açık yerde 00:30 hâlâ bir önceki günün servisidir */
export function serviceToday(openTo: number): string {
  return localDate(new Date(Date.now() - Math.max(openTo - 24, 0) * 3600_000).toISOString());
}
/** Servis günü + saat → ISO. Kapanıştan önceki gece saatleri ertesi takvim gününe düşer */
export function serviceAt(day: string, time: string, openTo: number): string {
  const late = minutes(time) < Math.max(openTo - 24, 0) * 60;
  return new Date(at(late ? addDays(day, 1) : day, time)).toISOString();
}
/** ISO → servis gününün başından itibaren dakika (ertesi gün 01:00 → 1500) */
export function serviceMinute(day: string, iso: string): number {
  return Math.round((new Date(iso).getTime() - new Date(at(day, "00:00")).getTime()) / 60000);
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

export type Kind = "restoran" | "meyhane" | "ocakbasi" | "kafe" | "kahvalti";
export const KINDS: Record<Kind, string> = { restoran: "Restoran", meyhane: "Meyhane", ocakbasi: "Ocakbaşı / kebapçı", kafe: "Kafe", kahvalti: "Kahvaltı / brunch" };

export const STATUS: Record<string, [string, string]> = {
  talep: ["Onay bekliyor", "w"],
  planli: ["Bekleniyor", ""],
  oturdu: ["Masada", "g"],
  tamam: ["Kalktı", ""],
  gelmedi: ["Gelmedi", "r"],
  iptal: ["İptal", "r"],
};
export const OCCASION: Record<string, string> = { dogum_gunu: "Doğum günü", yildonumu: "Yıl dönümü", is_yemegi: "İş yemeği", kutlama: "Kutlama" };
export const SOURCE: Record<string, string> = { telefon: "Telefonla", online: "İnternetten", kapida: "Kapıdan" };
export const PAYKIND: Record<string, string> = { kapora: "Kapora", hesap: "Hesap", iade: "İade" };
/** Masayı dolu tutan durumlar */
export const LIVE = ["talep", "planli", "oturdu"];
export const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** İadeler düşülmüş toplam */
export const net = (ps: { kind: string; amount: number | string }[]) => ps.reduce((a, p) => a + (p.kind === "iade" ? -1 : 1) * Number(p.amount), 0);
/** "1 sa 20 dk" */
export function dur(min: number): string {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return [h ? `${h} sa` : "", m || !h ? `${m} dk` : ""].filter(Boolean).join(" ");
}
