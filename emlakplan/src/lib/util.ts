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

/** İstanbul tarih + saat → ISO (Türkiye yıl boyu +03:00) */
export function toISO(date: string, time: string): string {
  return new Date(`${date}T${time}:00+03:00`).toISOString();
}
/** İçinde bulunulan haftanın pazartesisi */
export function monday(d: string): string {
  return addDays(d, -weekday(d));
}
/** "24 Aralık Perşembe 14:30" */
export function when(iso: string): string {
  return `${fdate(localDate(iso), true)} ${localTime(iso)}`;
}

export const KIND: Record<string, string> = { satilik: "Satılık", kiralik: "Kiralık" };
export const TYPE: Record<string, string> = { daire: "Daire", villa: "Villa / müstakil", isyeri: "İş yeri", arsa: "Arsa / tarla", bina: "Bina" };
export const ROOMS = ["1+0", "1+1", "2+1", "3+1", "3+2", "4+1", "4+2", "5+1", "5+2", "6+1"];
/** Portföy durumları */
export const LISTING: Record<string, [string, string]> = {
  aktif: ["Aktif", "g"], kapora: ["Kapora alındı", "w"], kapandi: ["Kapandı", ""], pasif: ["Pasif", "r"],
};
export const DEMAND: Record<string, [string, string]> = { aktif: ["Arıyor", "g"], bulundu: ["Buldu", ""], vazgecti: ["Vazgeçti", "r"] };
export const VIEWING: Record<string, [string, string]> = {
  talep: ["Onay bekliyor", "w"], planli: ["Planlandı", ""], yapildi: ["Yapıldı", "g"], gelmedi: ["Gelmedi", "r"], iptal: ["İptal", "r"],
};
export const INTEREST: Record<string, [string, string]> = { begendi: ["Beğendi", "g"], dusunuyor: ["Düşünüyor", "w"], begenmedi: ["Beğenmedi", "r"] };
export const OFFER: Record<string, [string, string]> = { gonderildi: ["Gönderildi", ""], istiyor: ["Görmek istiyor", "g"], ilgilenmedi: ["İlgilenmedi", "r"] };

export function place(l: { district: string; neighborhood?: string | null }): string {
  return [l.district, l.neighborhood].filter(Boolean).join(", ");
}
/** "Daire · 2+1 · 95 m²" */
export function specs(l: { type: string; rooms?: string | null; m2?: number | null }): string {
  return [TYPE[l.type], l.rooms, l.m2 ? `${new Intl.NumberFormat("tr-TR").format(l.m2)} m²` : null].filter(Boolean).join(" · ");
}
export function priceOf(l: { kind: string; price: number | string }): string {
  return tl(l.price) + (l.kind === "kiralik" ? " / ay" : "");
}
/** Talebin tek satırlık özeti */
export function wants(d: { kind: string; type: string | null; areas: string[]; rooms: string[]; min_price: number | null; max_price: number | null; min_m2: number | null }): string {
  const price = d.min_price && d.max_price ? `${tl(d.min_price)} – ${tl(d.max_price)}` : d.max_price ? `en çok ${tl(d.max_price)}` : d.min_price ? `en az ${tl(d.min_price)}` : null;
  return [`${KIND[d.kind]} ${d.type ? TYPE[d.type].toLocaleLowerCase("tr-TR") : "(tür fark etmez)"}`, d.rooms.join(" / "), d.areas.join(", "), price, d.min_m2 ? `en az ${d.min_m2} m²` : null].filter(Boolean).join(" · ");
}
/** Yetkinin bitmesine kaç gün var? (geçtiyse eksi, girilmediyse null) */
export function authLeft(d: string | null): number | null {
  if (!d) return null;
  return Math.round((parse(d).getTime() - parse(today()).getTime()) / 864e5);
}
