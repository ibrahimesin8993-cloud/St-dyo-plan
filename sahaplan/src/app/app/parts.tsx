import Link from "next/link";
import { confirmDeposit, setStatus } from "./actions";
import { STATUS, fdate, localDate, localTime, tl, waLink } from "@/lib/util";

export type Booking = {
  id: string; customer_id: string; field_id: string; subscription_id: string | null; starts_at: string; ends_at: string;
  price: number; deposit: number; status: string; note: string | null;
};

/** Müşterinin görünen adı: takım adı varsa önce o */
export const who = (c?: { name: string; team?: string | null }) => (c ? (c.team ? `${c.team} (${c.name})` : c.name) : "Müşteri");

export function StatusTag({ status }: { status: string }) {
  const [t, c] = STATUS[status] ?? [status, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}

/** Durum değiştirme düğmeleri */
export function StatusButtons({ b, back }: { b: Booking; back: string }) {
  const opts: [string, string][] =
    b.status === "talep" ? [["iptal", "Reddet"]]
    : b.status === "planli" ? [["geldi", "Geldi"], ["gelmedi", "Gelmedi"], ["iptal", "İptal"]]
    : [["planli", "Planlıya al"]];
  return (
    <span className="btns">
      {b.status === "talep" && <DepositButton b={b} back={back} />}
      {opts.map(([st, label]) => (
        <form key={st} action={setStatus} className="inline">
          <input type="hidden" name="id" value={b.id} />
          <input type="hidden" name="status" value={st} />
          <input type="hidden" name="back" value={back} />
          <button className={st === "iptal" || st === "gelmedi" ? "danger" : "link"}>{label}</button>
        </form>
      ))}
    </span>
  );
}

/** Online talep için: kapora geldi → onayla */
export function DepositButton({ b, back }: { b: Booking; back: string }) {
  return (
    <form action={confirmDeposit} className="inline">
      <input type="hidden" name="id" value={b.id} />
      <input type="hidden" name="method" value="Havale" />
      <input type="hidden" name="back" value={back} />
      <button className="link">{Number(b.deposit) > 0 ? `Kapora (${tl(b.deposit)}) alındı, onayla` : "Onayla"}</button>
    </form>
  );
}

export function reminderText(venue: string, field: string, name: string, b: Booking) {
  return `Merhaba ${name.split(" ")[0]}, ${fdate(localDate(b.starts_at), true)} saat ${localTime(b.starts_at)}-${localTime(b.ends_at)} ${field} rezervasyonunuzu hatırlatırız. Gelemeyecekseniz lütfen önceden haber verin. ${venue}`;
}

export function depositText(venue: string, name: string, b: Booking, note: string | null) {
  return `Merhaba ${name.split(" ")[0]}, ${fdate(localDate(b.starts_at), true)} saat ${localTime(b.starts_at)} talebinizi aldık. Rezervasyonun kesinleşmesi için ${tl(b.deposit)} kapora rica ederiz.${note ? " " + note : ""} ${venue}`;
}

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted" title="Telefon numarası yok">Telefon yok</span>;
  return <a className="btn wa" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

export function BookingLine({ b, name, field, back, children }: { b: Booking; name?: string; field?: string; back: string; children?: React.ReactNode }) {
  return (
    <li style={{ flexWrap: "wrap" }}>
      <span>
        <b>{localTime(b.starts_at)}</b>{" "}
        <Link href={`/app/rezervasyon/${b.id}`}>{name ?? "Müşteri"}</Link>{" "}
        <span className="muted">· {field}{b.subscription_id ? " · abonman" : ""}</span> <StatusTag status={b.status} />
      </span>
      <span className="btns" style={{ alignItems: "center" }}>
        {children}
        <StatusButtons b={b} back={back} />
      </span>
    </li>
  );
}
