import Link from "next/link";
import { setStatus } from "./actions";
import { STATUS, fdate, localDate, localTime, waLink } from "@/lib/util";

export type Appt = {
  id: string; client_id: string; pet_id: string | null; lane: string; title: string; starts_at: string; ends_at: string; price: number; status: string;
};

export function StatusTag({ status }: { status: string }) {
  const [t, c] = STATUS[status] ?? [status, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}

/** Durum değiştirme düğmeleri */
export function StatusButtons({ a, back }: { a: Appt; back: string }) {
  const opts: [string, string][] =
    a.status === "talep" ? [["planli", "Onayla"], ["iptal", "Reddet"]]
    : a.status === "planli" ? [["geldi", "Geldi"], ["gelmedi", "Gelmedi"], ["iptal", "İptal"]]
    : [["planli", "Planlıya al"]];
  return (
    <span className="btns">
      {opts.map(([st, label]) => (
        <form key={st} action={setStatus} className="inline">
          <input type="hidden" name="id" value={a.id} />
          <input type="hidden" name="status" value={st} />
          <input type="hidden" name="back" value={back} />
          <button className={st === "iptal" || st === "gelmedi" ? "danger" : "link"}>{label}</button>
        </form>
      ))}
    </span>
  );
}

export function reminderText(clinic: string, name: string, a: Appt, pet?: string) {
  return `Merhaba ${name.split(" ")[0]}, ${pet ? pet + " için " : ""}${fdate(localDate(a.starts_at), true)} saat ${localTime(a.starts_at)} randevunuzu (${a.title}) hatırlatmak isteriz. Gelemeyecekseniz lütfen haber verin. ${clinic}`;
}

export function vaccineText(clinic: string, owner: string, pet: string, vaccine: string, due: string) {
  return `Merhaba ${owner.split(" ")[0]}, ${pet} için ${vaccine} aşısının zamanı ${fdate(due, true)} itibarıyla geliyor. Randevu için bize yazabilir ya da arayabilirsiniz. Sağlıklı günler, ${clinic}`;
}

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted" title="Telefon numarası yok">Telefon yok</span>;
  return <a className="btn wa" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

export function ApptLine({ a, name, pet, back, children }: { a: Appt; name?: string; pet?: string; back: string; children?: React.ReactNode }) {
  return (
    <li style={{ flexWrap: "wrap" }}>
      <span>
        <b>{localTime(a.starts_at)}</b>{" "}
        <Link href={`/app/randevu/${a.id}`}>{pet ?? "Hayvan"}</Link>{" "}
        <span className="muted">({name ?? "sahibi"}) · {a.title}{a.lane === "kuafor" ? " · kuaför" : ""}</span> <StatusTag status={a.status} />
      </span>
      <span className="btns" style={{ alignItems: "center" }}>
        {children}
        <StatusButtons a={a} back={back} />
      </span>
    </li>
  );
}
