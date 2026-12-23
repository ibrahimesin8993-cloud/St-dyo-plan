import { headers } from "next/headers";
import { MEAL, fdate, hhmm, tl, waLink } from "@/lib/util";

export type Att = {
  id: string; child_id: string; date: string; status: string; in_time: string | null; out_time: string | null;
  picked_up_by: string | null; meal: string | null; nap_min: number | null; note: string | null;
};
export type Ann = { id: string; class_id: string | null; title: string; body: string; event_date: string | null; created_at: string };

export function Tag({ map, value }: { map: Record<string, [string, string]>; value: string }) {
  const [t, c] = map[value] ?? [value, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}

/** Sitenin tam adresi (paylaşılan bağlantılar için) */
export async function siteUrl(): Promise<string> {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

const first = (name?: string | null) => (name ?? "").trim().split(" ")[0];
const hi = (g?: string | null) => (g ? `Merhaba ${first(g)}, ` : "Merhaba, ");

/** Gün raporunun okunur özeti (mesajda ve veli sayfasında aynı bilgi) */
export function dayParts(a: Pick<Att, "in_time" | "out_time" | "picked_up_by" | "meal" | "nap_min" | "note">): string[] {
  return [
    a.in_time && `Geliş ${hhmm(a.in_time)}`,
    a.out_time && `Çıkış ${hhmm(a.out_time)}${a.picked_up_by ? ` (${a.picked_up_by} teslim aldı)` : ""}`,
    a.meal && `Yemek: ${MEAL[a.meal].toLocaleLowerCase("tr-TR")}`,
    a.nap_min != null && (a.nap_min > 0 ? `Uyku: ${a.nap_min} dk` : "Uyumadı"),
  ].filter(Boolean) as string[];
}

/** WhatsApp mesaj şablonları */
export const msg = {
  absent: (school: string, guardian: string | null, child: string) =>
    `${hi(guardian)}${first(child)} bugün okula gelmedi. Bilginiz var mı, bize haber verebilir misiniz? ${school}`,
  day: (school: string, guardian: string | null, child: string, a: Att) =>
    `${hi(guardian)}${first(child)} için ${fdate(a.date, true)} gün özeti:\n${dayParts(a).map((x) => `• ${x}`).join("\n")}${a.note ? `\n${a.note}` : ""}\n${school}`,
  debt: (school: string, guardian: string | null, child: string, amount: number) =>
    `${hi(guardian)}${first(child)} için vadesi geçmiş ${tl(amount)} ödeme görünüyor. Ödediyseniz bu mesajı dikkate almayın. ${school}`,
  link: (school: string, guardian: string | null, child: string, url: string) =>
    `${hi(guardian)}${first(child)} için yoklama, gün raporu, duyuru ve aidat bilgilerini bu sayfadan görebilirsiniz (size özeldir, paylaşmayın): ${url} ${school}`,
  hello: (school: string, guardian: string | null, child: string) => `${hi(guardian)}${first(child)} için ${school} ön kaydınız hakkında yazıyoruz. `,
  ann: (school: string, a: Ann, url?: string) =>
    `*${a.title}*\n${a.event_date ? `Tarih: ${fdate(a.event_date, true)}\n` : ""}${a.body}\n${url ? `\nOkuduğunuzu işaretlemek için: ${url}\n` : ""}${school}`,
};

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted" title="Telefon numarası yok">Telefon yok</span>;
  return <a className="btn wa" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}
