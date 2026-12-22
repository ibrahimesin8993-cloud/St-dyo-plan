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
  return new Intl.NumberFormat("tr-TR").format(Math.round(Number(n) || 0)) + "\u00a0₺";
}
export function hhmm(t?: string | null): string {
  return (t || "").slice(0, 5);
}
/** Saat (0-24) → "SS:00" */
export function hourLabel(h: number): string {
  return `${pad(h)}:00`;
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

/** Direksiyon dersi durumları */
export const LESSON: Record<string, [string, string]> = {
  planli: ["Planlı", ""],
  geldi: ["Yapıldı", "g"],
  gelmedi: ["Gelmedi", "r"],
  iptal: ["İptal", "r"],
};
export const STUDENT: Record<string, [string, string]> = {
  aday: ["Aday", "w"],
  aktif: ["Aktif", ""],
  mezun: ["Mezun", "g"],
  ayrildi: ["Ayrıldı", "r"],
};
export const RESULT: Record<string, [string, string]> = {
  bekliyor: ["Bekliyor", ""],
  gecti: ["Geçti", "g"],
  kaldi: ["Kaldı", "r"],
  girmedi: ["Girmedi", "r"],
};
export const EXAM: Record<string, string> = { teorik: "Teorik (e-Sınav)", direksiyon: "Direksiyon" };
/** Bir kayıtta her sınav türü için hak sayısı (yönetmelik m.15; girilmeyen sınav da hak düşürür) */
export const EXAM_RIGHTS = 4;

/** Kayıtta istenen evrak. İçeriği değil, yalnızca teslim alındığı kaydedilir. */
export const DOCS: [string, string][] = [
  ["kimlik", "Kimlik fotokopisi"],
  ["ogrenim", "Öğrenim belgesi"],
  ["foto", "2 biyometrik fotoğraf"],
  ["saglik", "Sürücü olur raporu"],
  ["sabika", "Adli sicil belgesi"],
];
export const GUARDIAN_DOC: [string, string] = ["muvafakat", "Veli muvafakatnamesi"];
export const docsFor = (minor: boolean) => (minor ? [...DOCS, GUARDIAN_DOC] : DOCS);

/** 18 yaşından küçük mü? Doğum tarihi yoksa veli adı yazılmış olmasına bakılır. */
export function isMinor(s: { birth_date?: string | null; guardian_name?: string | null }): boolean {
  if (!s.birth_date) return !!s.guardian_name;
  const [y, m, d] = s.birth_date.split("-").map(Number);
  return ymd(new Date(Date.UTC(y + 18, m - 1, d))) > today();
}

/** Aylık taksit tarihi: ayın son gününü aşmaz (31 Ocak → 28 Şubat) */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return ymd(new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))));
}

/** Ödemeleri en eski taksitten başlayarak dağıtır */
export function spread<T extends { due_date: string; amount: number | string }>(rows: T[], paid: number) {
  const t = today();
  let pool = paid;
  return rows.map((r) => {
    const amt = Number(r.amount);
    const cover = Math.min(Math.max(pool, 0), amt);
    pool -= cover;
    const left = amt - cover;
    const state: [string, string] = left <= 0 ? ["Ödendi", "g"] : r.due_date <= t ? [cover > 0 ? `${tl(left)} kaldı` : "Gecikti", "r"] : [cover > 0 ? `${tl(left)} kaldı` : "Bekliyor", ""];
    return { ...r, left, state };
  });
}
