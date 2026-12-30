import Link from "next/link";
import { saveFiling, setMeeting, setTask } from "./actions";
import type { Client, DocItem, Filing, Hearing, Meeting, Member, Task } from "@/lib/office";
import { FILING, HEARING, MEETING, daysLeft, daysTo, fdate, hour, localDate, periodName, tl, waLink, ydate } from "@/lib/util";
import WaButton from "./WaButton";

export { WaButton };
export function DueTag({ d, done }: { d: string; done?: boolean }) {
  if (done) return null;
  const n = daysTo(d);
  return <span className={`tag ${n < 0 ? "r" : n <= 3 ? "w" : ""}`}>{daysLeft(d)}</span>;
}
export const FilingTag = ({ s }: { s: string }) => <span className={`tag ${FILING[s]?.[1] ?? ""}`}>{FILING[s]?.[0] ?? s}</span>;
export const MeetingTag = ({ s }: { s: string }) => <span className={`tag ${MEETING[s]?.[1] ?? ""}`}>{MEETING[s]?.[0] ?? s}</span>;

const hi = (c: { name: string; contact?: string | null } | null | undefined) => `Merhaba ${c?.contact ? c.contact.split(" ")[0] : c?.name ?? ""}`;
const page = (c: { token?: string; share_page?: boolean } | null | undefined, site: string) => (c?.token && c.share_page ? ` Ayrıntı: ${site}/d/${c.token}` : "");
export const docText = (office: string, c: DocItem["clients"], items: { name: string }[], period: string, site: string) => `${hi(c)}, ${periodName(period)} evrakınızdan eksik kalanlar: ${items.map((i) => i.name).join(", ")}. Beyannameyi zamanında verebilmemiz için iletir misiniz?${page(c, site)} ${office}`;
export const taxText = (office: string, x: Filing, site: string) => `${hi(x.clients)}, ${periodName(x.period, x.every)} ${x.name} beyannameniz verildi. Ödenecek tutar ${tl(x.amount)}, son ödeme günü ${ydate(x.pay_on)}.${page(x.clients, site)} ${office}`;
/** Gizli dosyada mesaja mahkeme yazılmaz, yalnızca gün ve saat gider */
export const hearingText = (office: string, h: Hearing, site: string) => `${hi(h.matters?.clients)}, ${HEARING[h.kind].toLocaleLowerCase("tr")} gününüzü hatırlatırız: ${fdate(localDate(h.starts_at), true)} saat ${hour(h.starts_at)}${h.matters?.restricted ? "" : `${h.matters?.court ? `, ${h.matters.court}` : ""}${h.place ? `, ${h.place}` : ""}`}.${h.matters?.restricted ? "" : page(h.matters?.clients, site)} ${office}`;
export const debtText = (office: string, c: Client, sum: number, note: string | null, site: string) => `${hi(c)}, büromuzdaki hesabınızda günü geçen ${tl(sum)} görünüyor.${note ? ` ${note}` : ""}${page(c, site)} ${office}`;
export const meetingText = (office: string, m: Meeting, site: string, address: string | null) => `Merhaba ${m.name.split(" ")[0]}, görüşmeniz ${fdate(localDate(m.starts_at), true)} saat ${hour(m.starts_at)} için onaylandı.${address ? ` Adres: ${address}.` : ""} Değişiklik için: ${site}/g/${m.token} ${office}`;

/** Beyannamenin durum düğmeleri: tutar yazılıp "Verildi" denir */
export function FilingActions({ x, back, office, site }: { x: Filing; back: string; office: string; site: string }) {
  const hidden = <><input type="hidden" name="id" value={x.id} /><input type="hidden" name="back" value={back} /></>;
  if (x.status === "verildi")
    return (
      <span className="btns">
        {Number(x.amount) > 0 ? <><b>{tl(x.amount)}</b><span className="muted">{x.told_at ? "haber verildi" : `ödeme ${fdate(x.pay_on)}`}</span><WaButton href={waLink(x.clients?.phone, taxText(office, x, site))} label={x.told_at ? "Yine gönder" : "Tutarı bildir"} told={["filings", x.id]} /></> : <span className="muted">{x.amount === null ? "tutar yazılmadı" : "ödeme çıkmadı"}</span>}
        <form action={saveFiling} className="inline">{hidden}<input type="hidden" name="status" value="bekliyor" /><button className="link">Geri al</button></form>
      </span>
    );
  if (x.status === "yok") return <span className="btns"><form action={saveFiling} className="inline">{hidden}<input type="hidden" name="status" value="bekliyor" /><button className="link">Yeniden aç</button></form></span>;
  return (
    <span className="btns">
      {x.status === "bekliyor" && <form action={saveFiling} className="inline">{hidden}<input type="hidden" name="status" value="hazir" /><button className="ghost small">Hazır</button></form>}
      <form action={saveFiling} className="act">{hidden}<input type="hidden" name="status" value="verildi" />
        <input type="number" name="amount" min={0} step="0.01" defaultValue={x.amount ?? ""} placeholder="Tutar ₺" aria-label={`${x.clients?.name ?? ""} ${x.name} tutarı`} /><button className="small">Verildi</button></form>
    </span>
  );
}

export function HearingLine({ h, team, office, site, date = true }: { h: Hearing; team: Member[]; office: string; site: string; date?: boolean }) {
  const who = team.find((t) => t.user_id === (h.assignee ?? h.matters?.assignee))?.name;
  return (
    <li>
      <span><b>{date && `${fdate(localDate(h.starts_at))} `}{hour(h.starts_at)}</b> <Link href={`/app/dosyalar/${h.matter_id}`}>{h.matters?.clients?.name}</Link> <span className="muted">{[HEARING[h.kind], h.matters?.title, h.place || h.matters?.court, who].filter(Boolean).join(" · ")}</span></span>
      <span className="btns" style={{ alignItems: "center" }}>{h.told_at && <span className="tag g">haber verildi</span>}<WaButton href={waLink(h.matters?.clients?.phone, hearingText(office, h, site))} label="Hatırlat" told={["hearings", h.id]} /></span>
    </li>
  );
}
export function TaskLine({ x, team, back, children }: { x: Task; team: Member[]; back: string; children?: React.ReactNode }) {
  const who = team.find((t) => t.user_id === x.assignee)?.name, href = x.matter_id ? `/app/dosyalar/${x.matter_id}` : x.client_id ? `/app/muvekkiller/${x.client_id}` : null;
  return (
    <li>
      <span>
        <b style={x.done_at ? { textDecoration: "line-through" } : undefined}>{x.title}</b> {x.kind === "sure" && <span className="tag r">yasal süre</span>} <DueTag d={x.due_on} done={!!x.done_at} /><br />
        <span className="muted">{ydate(x.due_on)}{href && x.clients && <> · <Link href={href}>{x.clients.name}{x.matters && `, ${x.matters.title}`}</Link></>}{who && ` · ${who}`}</span>
        {x.basis && <><br /><span className="muted">{x.basis}</span></>}
      </span>
      <span className="btns" style={{ alignItems: "center" }}>
        <form action={setTask} className="inline"><input type="hidden" name="id" value={x.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="done" value={x.done_at ? "0" : "1"} /><button className={x.done_at ? "link" : "ghost small"}>{x.done_at ? "Yeniden aç" : "Bitti"}</button></form>
        {children}
      </span>
    </li>
  );
}
export function MeetingButtons({ x, back, office, site, address }: { x: Meeting; back: string; office: string; site: string; address: string | null }) {
  const past = new Date(x.starts_at).getTime() < Date.now();
  const opts: [string, string][] = x.status === "talep" ? [["onayli", "Onayla"], ["iptal", "Reddet"]] : x.status === "onayli" ? (past ? [["geldi", "Görüşüldü"], ["gelmedi", "Gelmedi"]] : [["iptal", "İptal et"]]) : [["onayli", "Geri al"]];
  return (
    <span className="btns" style={{ alignItems: "center" }}>
      {x.status === "onayli" && !past && <WaButton href={waLink(x.phone, meetingText(office, x, site, address))} label="Onayı bildir" />}
      {opts.map(([st, label]) => <form key={st} action={setMeeting} className="inline"><input type="hidden" name="id" value={x.id} /><input type="hidden" name="status" value={st} /><input type="hidden" name="back" value={back} /><button className={st === "iptal" ? "danger" : ["onayli", "geldi"].includes(st) && x.status !== "iptal" ? "small" : "link"}>{label}</button></form>)}
      {!x.client_id && ["onayli", "geldi"].includes(x.status) && <Link href={`/app/muvekkiller?gorusme=${x.id}#yeni`}>Müvekkil yap</Link>}
    </span>
  );
}
export const Assignee = ({ team, value, label = "Sorumlu" }: { team: Member[]; value?: string | null; label?: string }) => (
  <label>{label}<select name="assignee" defaultValue={value ?? ""}><option value="">Belli değil</option>{team.map((t) => <option key={t.user_id} value={t.user_id}>{t.name}</option>)}</select></label>
);
