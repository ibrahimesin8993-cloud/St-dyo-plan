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
/** "2 Ocak 2027" */
export function fdateY(s?: string | null): string {
  if (!s) return "";
  return parse(s.slice(0, 10)).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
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
/** Plakayı sadeleştirir: "34 abc 123" → "34ABC123" (veritabanındaki norm_plate ile aynı) */
export function normPlate(p?: string | null): string {
  const map: Record<string, string> = { ı: "I", i: "I", İ: "I", ç: "C", ğ: "G", ö: "O", ş: "S", ü: "U", Ç: "C", Ğ: "G", Ö: "O", Ş: "S", Ü: "U" };
  return (p || "").replace(/[ıiİçğöşüÇĞÖŞÜ]/g, (c) => map[c] ?? c).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}
export function isPlate(p: string): boolean {
  return /^[A-Z0-9]{4,10}$/.test(p);
}
/** "34ABC123" → "34 ABC 123" (Türk plakası değilse olduğu gibi) */
export function fmtPlate(p?: string | null): string {
  const m = (p || "").match(/^(\d{2})([A-Z]{1,3})(\d{2,5})$/);
  return m ? `${m[1]} ${m[2]} ${m[3]}` : p || "";
}
export function km(n?: number | null): string {
  return n == null ? "–" : new Intl.NumberFormat("tr-TR").format(n) + " km";
}
export function addMonths(s: string, n: number): string {
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return ymd(t);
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

export const FUELS: Record<string, string> = { benzin: "Benzin", dizel: "Dizel", lpg: "LPG", hibrit: "Hibrit", elektrik: "Elektrik" };

/** İş emri durumları: [etiket, renk sınıfı] */
export const WO_STATUS: Record<string, [string, string]> = {
  acik: ["Kabul edildi", ""],
  islemde: ["İşlemde", "w"],
  parca: ["Parça bekliyor", "w"],
  hazir: ["Hazır", "g"],
  teslim: ["Teslim edildi", "g"],
  iptal: ["İptal", "r"],
};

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
  busy: { starts_at: string; ends_at: string; bay?: number }[]; notBefore?: number;
  /** Aynı anda çalışılabilen alan (lift / kanal) sayısı; en az biri tüm süre boyunca boşsa saat uygundur */
  bays?: number;
}): string[] {
  const { date, start, end, busy } = opts;
  const len = opts.minutes;
  const step = opts.step ?? (len >= 45 ? 30 : 15);
  const out: string[] = [];
  const bays = Math.max(1, opts.bays ?? 1);
  const b = busy.map((x) => [new Date(x.starts_at).getTime(), new Date(x.ends_at).getTime(), x.bay ?? 1]);
  for (let m = minutes(start); m + len <= minutes(end); m += step) {
    const s = new Date(at(date, fromMinutes(m))).getTime();
    const e = s + len * 60000;
    if (opts.notBefore && s < opts.notBefore) continue;
    const used = new Set(b.filter(([bs, be]) => s < be && e > bs).map(([, , bay]) => bay));
    let free = false;
    for (let i = 1; i <= bays; i++) if (!used.has(i)) free = true;
    if (!free) continue;
    out.push(fromMinutes(m));
  }
  return out;
}
