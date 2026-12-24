import { headers } from "next/headers";
import type { Agent, Customer, Listing, Match } from "@/lib/office";
import { place, priceOf, specs, tl, waLink, when } from "@/lib/util";
import SendOffer from "./SendOffer";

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
export const hi = (name?: string | null) => (name ? `Merhaba ${first(name)}, ` : "Merhaba, ");
type Brief = Pick<Listing, "title" | "kind" | "type" | "district" | "neighborhood" | "rooms" | "m2" | "price">;

/** WhatsApp mesaj şablonları */
export const msg = {
  offer: (office: string, name: string, l: Brief, url?: string) =>
    `${hi(name)}aradığınıza uyan bir portföyümüz var:\n*${l.title}*\n${place(l)} · ${specs(l)}\n${priceOf(l)}\n${url ? `\nAyrıntı ve görmek isterseniz: ${url}\n` : ""}${office}`,
  planned: (office: string, name: string, title: string, iso: string, agent?: string | null) =>
    `${hi(name)}"${title}" için yer gösterme randevunuz ${when(iso)}.${agent ? ` Danışmanınız ${agent}.` : ""} Gelemeyecekseniz haber vermeniz yeterli. ${office}`,
  authEnds: (office: string, name: string | null, title: string, left: number) =>
    `${hi(name)}"${title}" için bize verdiğiniz yetki ${left < 0 ? "doldu" : left === 0 ? "bugün doluyor" : `${left} gün sonra doluyor`}. İlanın yayında kalması için e-Devlet'ten yetkiyi yenilemeniz ve sözleşmemizi uzatmamız gerekiyor. ${office}`,
  debt: (office: string, name: string | null, title: string, amount: number) =>
    `${hi(name)}"${title}" işlemi için ${tl(amount)} hizmet bedeli (KDV dahil) görünüyor. Ödediyseniz bu mesajı dikkate almayın. ${office}`,
  link: (office: string, name: string, url: string) =>
    `${hi(name)}size gönderdiğimiz portföyleri, randevularınızı ve taşınmazınızın gösterim durumunu bu sayfadan görebilirsiniz (size özeldir, paylaşmayın): ${url} ${office}`,
};

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted" title="Telefon numarası yok">Telefon yok</span>;
  return <a className="btn wa" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

export function AgentSelect({ agents, value, name = "agent_id", empty = "Atanmadı" }: { agents: Agent[]; value?: string | null; name?: string; empty?: string }) {
  return (
    <select name={name} defaultValue={value ?? ""}>
      <option value="">{empty}</option>
      {agents.filter((a) => a.active || a.id === value).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select>
  );
}
export function CustomerSelect({ list, value, name = "customer_id", required = false }: { list: Pick<Customer, "id" | "name" | "phone">[]; value?: string | null; name?: string; required?: boolean }) {
  return (
    <select name={name} defaultValue={value ?? ""} required={required}>
      <option value="">{required ? "Müşteri seç" : "Seçilmedi"}</option>
      {list.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</option>)}
    </select>
  );
}

/** Eşleşmenin ne kadar uyduğunu söyler */
export function Fit({ m }: { m: Match }) {
  const near = [m.over_pct > 0 && `bütçenin %${m.over_pct} üstünde`, m.small && "istenenden küçük"].filter(Boolean).join(", ");
  return near ? <span className="tag w">Yakın: {near}</span> : <span className="tag g">Tam uyuyor</span>;
}

export function OfferButton({ m, office, token, site, back }: { m: Match; office: string; token?: string; site: string; back: string }) {
  const url = token ? `${site}/t/${token}` : undefined;
  return <SendOffer href={waLink(m.customer_phone, msg.offer(office, m.customer_name, m, url))} customer={m.customer_id} listing={m.listing_id} back={back} />;
}
