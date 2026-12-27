import Link from "next/link";
import { assignTeam, setStatus } from "./actions";
import type { Job, Leave, Team } from "@/lib/firm";
import { STATUS, amount, fdate, hour, localDate, span, tl, waLink } from "@/lib/util";

export const customerName = (j: Pick<Job, "customers">) => j.customers?.name ?? "Müşteri";
export const place = (a: Job["addresses"]) => [a?.label, a?.district].filter(Boolean).join(", ");
export const total = (j: Pick<Job, "price" | "extra">) => Number(j.price) + Number(j.extra);

export function StatusTag({ status }: { status: string }) {
  const [t, c] = STATUS[status] ?? [status, ""];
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
export function teamBusy(j: { id?: string; starts_at: string; minutes: number }, teams: Team[], jobs: Pick<Job, "id" | "team_id" | "starts_at" | "minutes" | "busy_until" | "status">[], leaves: Leave[], travel: number) {
  const a = new Date(j.starts_at).getTime(), b = a + (j.minutes + travel) * 6e4, day = localDate(j.starts_at);
  return new Map(teams.map((t) => {
    if (leaves.some((l) => (l.team_id === null || l.team_id === t.id) && l.starts <= day && l.ends >= day)) return [t.id, "izinli"];
    const x = jobs.find((o) => o.id !== j.id && o.team_id === t.id && ["talep", "planli", "basladi"].includes(o.status) && new Date(o.starts_at).getTime() < b && new Date(o.busy_until).getTime() > a);
    return [t.id, x ? `dolu ${span(x.starts_at, x.minutes)}` : ""];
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

const hi = (j: Pick<Job, "customers">) => `Merhaba ${customerName(j).split(" ")[0]}`;
const when = (j: Job) => `${fdate(localDate(j.starts_at), true)} saat ${hour(j.starts_at)}`;
export const remindText = (firm: string, j: Job, site: string) => `${hi(j)}, ${when(j)} için ${j.title.toLocaleLowerCase("tr")} randevunuz var. Ekibimiz adresinize gelecek. Ayrıntı ve değişiklik: ${site}/d/${j.token} ${firm}`;
export const confirmText = (firm: string, j: Job, site: string) => `${hi(j)}, talebiniz onaylandı: ${j.title}, ${when(j)}, ${tl(total(j))}. Ayrıntı: ${site}/d/${j.token} ${firm}`;
export const doneText = (firm: string, j: Job, left: number, site: string) => `${hi(j)}, temizliğiniz tamamlandı.${left > 0 ? ` Kalan tutar: ${tl(left)}.` : " Ödemeniz alındı, teşekkür ederiz."} Yapılanları görüp puan verebilirsiniz: ${site}/d/${j.token} ${firm}`;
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
        <span className="muted">{date && `${fdate(localDate(j.starts_at))} `}{span(j.starts_at, j.minutes)} · {[j.title, amount(j.qty, j.services?.unit), place(j.addresses), team].filter(Boolean).join(" · ")}</span>{" "}
        {j.status !== "planli" && <StatusTag status={j.status} />}
      </span>
      <span className="btns" style={{ alignItems: "center" }}>
        {children}
        {buttons && <StatusButtons j={j} back={back} />}
      </span>
    </li>
  );
}
