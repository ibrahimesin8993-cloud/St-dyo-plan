export const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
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
export function monday(s: string): string {
  return addDays(s, -weekday(s));
}
export function isDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}
export function fdate(s?: string | null): string {
  if (!s) return "";
  return parse(s).toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
}
export function tl(n: number | string | null | undefined): string {
  return new Intl.NumberFormat("tr-TR").format(Math.round(Number(n) || 0)) + " ₺";
}
export function hhmm(t?: string | null): string {
  return (t || "").slice(0, 5);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
}
