import Link from "next/link";
import { assignTeam, setStatus } from "./actions";
import type { Job, Leave, Quote, Team } from "@/lib/firm";
import { QSTATUS, STATUS, fdate, hour, localDate, span, sums, tl, waLink } from "@/lib/util";

export const customerName = (j: { customers: { name: string } | null }) => j.customers?.name ?? "Müşteri";
export const place = (a: Job["addresses"]) => [a?.label, a?.district].filter(Boolean).join(", ");
export const total = (j: Pick<Job, "job_items" | "discount" | "vat">) => sums(j.job_items, j.discount, j.vat).total;
/** "09:00–11:00" ya da çok günlük işte "3 gün, 12 – 14 Haz" */
export const time = (j: Pick<Job, "starts_at" | "minutes" | "days" | "last_day">) => (j.days > 1 ? `${span(j.starts_at, j.minutes)}, ${j.days} gün (${fdate(localDate(j.starts_at))} – ${fdate(j.last_day)})` : span(j.starts_at, j.minutes));

export function StatusTag({ status }: { status: string }) {
  const [t, c] = STATUS[status] ?? [status, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}
export function QuoteTag({ status }: { status: string }) {
  const [t, c] = QSTATUS[status] ?? [status, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}
export const Stars = ({ n }: { n: number }) => <span aria-label={`5 üzerinden ${n}`} style={{ color: n <= 3 ? "var(--bad)" : "inherit", whiteSpace: "nowrap" }}>{"★".repeat(n)}{"☆".repeat(5 - n)}</span>;

/** Durum değiştirme düğmeleri: her durumda yalnızca mantıklı sonraki adımlar */
export function StatusButtons({ j, back }: { j: Job; back: string }) {
  const opts: [string, string][] =
    j.status === "talep" ? [["planli", "Onayla"], ["iptal", "Reddet"]]
    : j.status === "planli" ? (new Date(j.starts_at).getTime() < Date.now() + 36e5 ? [["bitti", "Bitti"], ["basladi", "Başladı"], ["iptal", "İptal et"]] : [["iptal", "İptal et"]])
    : j.status === "basladi" ? [["bitti", "Bitti"], ["planli", "Başlamadı"]]
    : j.status === "bitti" ? [["planli", "Bitmedi, geri al"]]
    : [["planli", "Geri al"]];
  return (
    <span className="btns">
      {opts.map(([st, label], i) => (
        <form key={st} action={setStatus} className="inline">
          <input type="hidden" name="id" value={j.id} />
          <input type="hidden" name="status" value={st} />
          <input type="hidden" name="back" value={back} />
          <button className={st === "iptal" ? "danger" : i === 0 && ["talep", "planli", "basladi"].includes(j.status) ? "small" : "link"}>{label}</button>
        </form>
      ))}
    </span>
  );
}

/** Ekiplerin bu iş için uygunluğu: aynı saatte başka işi ya da izni olan ekip nedeni ile döner */
export function teamBusy(j: { id?: string; starts_at: string; minutes: number; days: number; last_day: string }, teams: Team[], jobs: Pick<Job, "id" | "team_id" | "starts_at" | "minutes" | "days" | "last_day" | "busy_until" | "status">[], leaves: Leave[], travel: number) {
  const a = new Date(j.starts_at).getTime(), b = a + (j.days - 1) * 864e5 + (j.minutes + travel) * 6e4, day = localDate(j.starts_at);
  return new Map(teams.map((t) => {
    if (leaves.some((l) => (l.team_id === null ? l.starts <= day && l.ends >= day : l.team_id === t.id && l.starts <= j.last_day && l.ends >= day))) return [t.id, "izinli"];
    const x = jobs.find((o) => o.id !== j.id && o.team_id === t.id && ["talep", "planli", "basladi"].includes(o.status) && new Date(o.starts_at).getTime() < b && new Date(o.busy_until).getTime() > a);
    return [t.id, x ? `dolu ${x.days > 1 ? `${fdate(localDate(x.starts_at))} – ${fdate(x.last_day)}` : span(x.starts_at, x.minutes)}` : ""];
  }));
}

/** Tek dokunuşla ekip seçme */
export function TeamPicker({ j, teams, busy, back }: { j: Job; teams: Team[]; busy: Map<string, string>; back: string }) {
  const act = teams.filter((t) => t.active || t.id === j.team_id);
  return (
    <form action={assignTeam} className="btns" key={j.id + j.team_id} style={{ flexWrap: "nowrap" }}>
      <input type="hidden" name="id" value={j.id} /><input type="hidden" name="back" value={back} />
      <select name="team_id" aria-label="Ekip" defaultValue={j.team_id ?? act.find((t) => !busy.get(t.id))?.id ?? ""} style={{ minHeight: 36, padding: "4px 8px", width: "auto", maxWidth: 210 }}>
        <option value="">Ekip yok</option>
        {act.map((t) => <option key={t.id} value={t.id} disabled={!!busy.get(t.id) && t.id !== j.team_id}>{t.name}{busy.get(t.id) && t.id !== j.team_id ? ` (${busy.get(t.id)})` : ""}</option>)}
      </select>
      <button className="small">Ata</button>
    </form>
  );
}

const hi = (j: { customers: { name: string } | null }) => `Merhaba ${customerName(j).split(" ")[0]}`;
const when = (j: Job) => `${fdate(localDate(j.starts_at), true)} saat ${hour(j.starts_at)}`;
export const remindText = (firm: string, j: Job, site: string) => `${hi(j)}, ${when(j)} için "${j.title}" randevunuz var. Ustamız adresinize gelecek. Ayrıntı ve değişiklik: ${site}/d/${j.token} ${firm}`;
export const confirmText = (firm: string, j: Job, site: string) => `${hi(j)}, talebiniz onaylandı: ${j.title}, ${when(j)}. Ayrıntı: ${site}/d/${j.token} ${firm}`;
export const doneText = (firm: string, j: Job, left: number, site: string) => `${hi(j)}, işiniz tamamlandı: ${j.title}.${left > 0 ? ` Kalan tutar: ${tl(left)}.` : total(j) > 0 ? " Ödemeniz alındı, teşekkür ederiz." : ""}${j.warranty_months ? " Garanti belgeniz ve yapılanlar:" : " Yapılanları görüp puan verebilirsiniz:"} ${site}/d/${j.token} ${firm}`;
export const quoteText = (firm: string, q: Pick<Quote, "customers" | "title" | "valid_until" | "token">, sum: number, site: string) => `${hi(q)}, "${q.title}" için teklifimiz hazır: ${tl(sum)}. ${fdate(q.valid_until)} tarihine kadar geçerli. İnceleyip onaylamak için: ${site}/t/${q.token} ${firm}`;
export const quoteAsk = (firm: string, q: Pick<Quote, "customers" | "title" | "valid_until" | "token">, site: string) => `${hi(q)}, "${q.title}" teklifimize bakabildiniz mi? Sorunuz varsa yazın, ${fdate(q.valid_until)} tarihine kadar geçerli: ${site}/t/${q.token} ${firm}`;
export const careText = (firm: string, name: string, device: string, link: string) => `Merhaba ${name.split(" ")[0]}, ${device} için bakım zamanı geldi. Size uygun bir gün ayarlayalım mı?${link ? ` Buradan da seçebilirsiniz: ${link}` : ""} ${firm}`;
export const teamText = (t: Team, site: string) => `Merhaba${t.members ? ` ${t.members.split(",")[0].trim()}` : ""}, ${t.name} için günün işleri, adresler ve yol tarifi: ${site}/e/${t.token}`;

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted">Telefon yok</span>;
  return <a className="btn wa small" href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

export function JobLine({ j, team, back, children, buttons = true, date = true }: { j: Job; team?: string | null; back: string; children?: React.ReactNode; buttons?: boolean; date?: boolean }) {
  return (
    <li>
      <span>
        <Link href={`/app/is/${j.id}`}><b>{customerName(j)}</b></Link>{" "}
        <span className="muted">{date && j.days === 1 && `${fdate(localDate(j.starts_at))} `}{time(j)} · {[j.title, place(j.addresses), team].filter(Boolean).join(" · ")}</span>{" "}
        {j.warranty_of && <span className="tag">garanti</span>} {j.status !== "planli" && <StatusTag status={j.status} />}
      </span>
      <span className="btns" style={{ alignItems: "center" }}>
        {children}
        {buttons && <StatusButtons j={j} back={back} />}
      </span>
    </li>
  );
}
