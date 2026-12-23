export const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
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
/** İstanbul saatine göre şu an (SS:DD) */
export function nowTime(): string {
  return localTime(new Date().toISOString());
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
export function hhmm(t?: string | null): string {
  return (t || "").slice(0, 5);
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

export const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** "2026-12-01" → "Aralık 2026" */
export function monthName(d: string): string {
  return `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
}

/** Yoklama durumları */
export const ATT: Record<string, [string, string]> = {
  geldi: ["Geldi", "g"],
  gelmedi: ["Gelmedi", "r"],
  izinli: ["İzinli", ""],
};
export const CHILD: Record<string, [string, string]> = {
  aday: ["Aday", "w"],
  aktif: ["Aktif", "g"],
  mezun: ["Mezun", ""],
  ayrildi: ["Ayrıldı", "r"],
};
export const MEAL: Record<string, string> = { hepsi: "Hepsini yedi", yarisi: "Yarısını yedi", az: "Az yedi", yemedi: "Yemedi" };
export const RELATIONS = ["Anne", "Baba", "Büyükanne", "Büyükbaba", "Teyze", "Hala", "Amca", "Dayı", "Bakıcı", "Servis görevlisi", "Diğer"];

/** Yaş: 2 yaşına kadar ay, sonra "3 yaş 4 ay" */
export function age(birth?: string | null): string {
  if (!birth) return "";
  const [y, m, d] = birth.split("-").map(Number), [ty, tm, td] = today().split("-").map(Number);
  const months = (ty - y) * 12 + tm - m - (td < d ? 1 : 0);
  if (months < 0) return "";
  if (months < 24) return `${months} aylık`;
  return `${Math.floor(months / 12)} yaş${months % 12 ? ` ${months % 12} ay` : ""}`;
}
/** Önümüzdeki `n` gün içinde doğum günü varsa tarihini döndürür */
export function nextBirthday(birth: string | null, n: number): string | null {
  if (!birth) return null;
  const t = today();
  for (let i = 0; i <= n; i++) {
    const d = addDays(t, i);
    if (d.slice(5) === birth.slice(5) && d.slice(0, 4) > birth.slice(0, 4)) return d;
  }
  return null;
}

/** Ay ekle: ayın son gününü aşmaz (31 Ocak → 28 Şubat) */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return ymd(new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))));
}

/** Ödemeleri en eski borçtan başlayarak dağıtır */
export function spread<T extends { due_date: string; amount: number | string }>(rows: T[], paid: number) {
  const t = today();
  let pool = paid;
  return rows.map((r) => {
    const amt = Number(r.amount);
    const cover = Math.min(Math.max(pool, 0), amt);
    pool -= cover;
    const left = amt - cover;
    const state: [string, string] = left <= 0 ? ["Ödendi", "g"] : r.due_date < t ? [cover > 0 ? `${tl(left)} kaldı` : "Gecikti", "r"] : [cover > 0 ? `${tl(left)} kaldı` : "Bekliyor", ""];
    return { ...r, left, state };
  });
}
