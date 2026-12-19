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
export function monday(s: string): string {
  return addDays(s, -weekday(s));
}
export function isDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parse(s).getTime());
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
  return new Intl.NumberFormat("tr-TR").format(Math.round(Number(n) || 0)) + " ₺";
}
export function hhmm(t?: string | null): string {
  return (t || "").slice(0, 5);
}
export function minutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
export function fromMinutes(n: number): string {
  return `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
}
/** Hayvanın yaşı: 1 yaşından küçükse ay olarak ("7 aylık"), değilse "3 yaş" */
export function age(birth?: string | null): string | null {
  if (!birth) return null;
  const t = today();
  let months = (Number(t.slice(0, 4)) - Number(birth.slice(0, 4))) * 12 + Number(t.slice(5, 7)) - Number(birth.slice(5, 7));
  if (t.slice(8, 10) < birth.slice(8, 10)) months--;
  if (months < 0) return null;
  if (months < 12) return `${months} aylık`;
  return `${Math.floor(months / 12)} yaş`;
}
/** İki tarih arasındaki gün farkı (b - a) */
export function daysBetween(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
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

export const STATUS: Record<string, [string, string]> = {
  talep: ["Onay bekliyor", "w"],
  planli: ["Planlı", ""],
  geldi: ["Geldi", "g"],
  gelmedi: ["Gelmedi", "r"],
  iptal: ["İptal", "r"],
};

/**
 * Bir gün için boş randevu saatlerini hesaplar.
 * busy: o günle çakışabilecek dolu aralıklar (ISO). step: dakikalık adım.
 */
export function freeSlots(opts: {
  date: string; start: string; end: string; minutes: number; step?: number;
  busy: { starts_at: string; ends_at: string }[]; notBefore?: number;
}): string[] {
  const { date, start, end, busy } = opts;
  const len = opts.minutes;
  const step = opts.step ?? (len >= 45 ? 30 : 15);
  const out: string[] = [];
  const b = busy.map((x) => [new Date(x.starts_at).getTime(), new Date(x.ends_at).getTime()]);
  for (let m = minutes(start); m + len <= minutes(end); m += step) {
    const s = new Date(at(date, fromMinutes(m))).getTime();
    const e = s + len * 60000;
    if (opts.notBefore && s < opts.notBefore) continue;
    if (b.some(([bs, be]) => s < be && e > bs)) continue;
    out.push(fromMinutes(m));
  }
  return out;
}
