import Link from "next/link";
import { setStatus } from "./actions";
import { STATUS, WO_STATUS, fdate, fdateY, fmtPlate, km, localDate, localTime, waLink } from "@/lib/util";

export type Appt = {
  id: string; client_id: string; vehicle_id: string | null; plate: string | null; bay: number;
  title: string; starts_at: string; ends_at: string; price: number; status: string;
};

export function Plate({ p, id, big }: { p?: string | null; id?: string | null; big?: boolean }) {
  if (!p) return null;
  const cls = "plate" + (big ? " big" : "");
  return id ? <Link className={cls} href={`/app/araclar/${id}`}>{fmtPlate(p)}</Link> : <span className={cls}>{fmtPlate(p)}</span>;
}

export function WoTag({ status }: { status: string }) {
  const [t, c] = WO_STATUS[status] ?? [status, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}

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

const first = (name: string) => name.split(" ")[0];

export function reminderText(shop: string, name: string, a: Appt, plate?: string | null) {
  const p = plate || a.plate;
  return `Merhaba ${first(name)}, ${fdate(localDate(a.starts_at), true)} saat ${localTime(a.starts_at)}${p ? ` ${fmtPlate(p)} plakalı aracınız için` : ""} ${a.title.toLocaleLowerCase("tr-TR")} randevunuzu hatırlatmak isteriz. Gelemeyecekseniz lütfen haber verin. ${shop}`;
}

/** İş emri durum / teklif bağlantısı ile WhatsApp mesajı */
export function orderText(shop: string, name: string, plate: string, status: string, link: string, total: string) {
  const p = fmtPlate(plate);
  if (status === "hazir") return `Merhaba ${first(name)}, ${p} plakalı aracınız hazır, teslim alabilirsiniz. Tutar: ${total}. Ayrıntılar: ${link} ${shop}`;
  return `Merhaba ${first(name)}, ${p} plakalı aracınız için yapılacak işlemler ve tutar (${total}) aşağıdaki bağlantıda. İncelediyseniz "Onaylıyorum" düğmesine basabilirsiniz: ${link} ${shop}`;
}

export function maintenanceText(shop: string, name: string, plate: string, nextDate?: string | null, nextKm?: number | null) {
  const when = [nextDate ? fdateY(nextDate) : "", nextKm ? km(nextKm) : ""].filter(Boolean).join(" / ");
  return `Merhaba ${first(name)}, ${fmtPlate(plate)} plakalı aracınızın bakım zamanı yaklaşıyor${when ? ` (${when})` : ""}. Randevu için bu mesaja yanıt verebilirsiniz. ${shop}`;
}

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted" title="Telefon numarası yok">Telefon yok</span>;
  return <a className="btn wa" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

export function ApptLine({ a, name, back, children }: { a: Appt; name?: string; back: string; children?: React.ReactNode }) {
  return (
    <li style={{ flexWrap: "wrap" }}>
      <span>
        <b>{localTime(a.starts_at)}</b>{" "}
        <Link href={`/app/randevu/${a.id}`}>{name ?? "Müşteri"}</Link>{" "}
        <Plate p={a.plate} />{" "}
        <span className="muted">· {a.title}</span> <StatusTag status={a.status} />
      </span>
      <span className="btns" style={{ alignItems: "center" }}>
        {children}
        <StatusButtons a={a} back={back} />
      </span>
    </li>
  );
}
