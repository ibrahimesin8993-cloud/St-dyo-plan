import Link from "next/link";
import { closeTable, confirmDeposit, setStatus } from "./actions";
import type { Reservation, Table } from "@/lib/rest";
import { OCCASION, STATUS, fdate, localTime, tl, waLink } from "@/lib/util";

export const guest = (r: Pick<Reservation, "customers" | "guest_name" | "source">) => r.customers?.name ?? r.guest_name ?? "Kapıdan gelen";

/** Rezervasyonun masa adları: "M4 + M5" */
export function tableNames(r: Reservation, tables: Map<string, Table>) {
  return r.reservation_tables.map((t) => tables.get(t.table_id)?.name).filter(Boolean).sort((a, b) => a!.localeCompare(b!, "tr", { numeric: true })).join(" + ");
}

export function StatusTag({ status }: { status: string }) {
  const [t, c] = STATUS[status] ?? [status, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}

/** Durum değiştirme düğmeleri: her durumda yalnızca mantıklı sonraki adımlar */
export function StatusButtons({ r, back, close = true }: { r: Reservation; back: string; close?: boolean }) {
  const started = new Date(r.starts_at).getTime() < Date.now();
  const opts: [string, string][] =
    r.status === "talep" ? [["iptal", "Reddet"]]
    : r.status === "planli" ? [["oturdu", "Oturdu"], started ? ["gelmedi", "Gelmedi"] : ["iptal", "İptal"]]
    : r.status === "oturdu" ? [["planli", "Geri al"]]
    : r.status === "tamam" ? [["oturdu", "Geri al"]]
    : [["planli", "Geri al"]];
  return (
    <span className="btns">
      {r.status === "talep" && <ConfirmButton r={r} back={back} />}
      {r.status === "oturdu" && close && (
        <form action={closeTable} className="inline"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} /><button className="link">Kalktı</button></form>
      )}
      {opts.map(([st, label]) => (
        <form key={st} action={setStatus} className="inline">
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="status" value={st} />
          <input type="hidden" name="back" value={back} />
          <button className={st === "iptal" || st === "gelmedi" ? "danger" : "link"}>{label}</button>
        </form>
      ))}
    </span>
  );
}

/** Online talep için: kapora geldiyse kaydet, rezervasyonu onayla */
export function ConfirmButton({ r, back }: { r: Reservation; back: string }) {
  return (
    <form action={confirmDeposit} className="inline">
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="method" value="Havale" />
      <input type="hidden" name="back" value={back} />
      <button className="link">{Number(r.deposit) > 0 ? `${tl(r.deposit)} kapora alındı, onayla` : "Onayla"}</button>
    </form>
  );
}

const hi = (r: Reservation) => `Merhaba ${guest(r).split(" ")[0]}`;
const whenText = (r: Reservation) => `${fdate(r.day, true)} saat ${localTime(r.starts_at)}`;
export function confirmText(place: string, r: Reservation, site: string) {
  return `${hi(r)}, ${whenText(r)} için ${r.party} kişilik masanız hazır olacak. Geliyorsanız ya da planınız değiştiyse tek dokunuşla bildirin: ${site}/d/${r.token} ${place}`;
}
export function lateText(place: string, r: Reservation) {
  return `${hi(r)}, saat ${localTime(r.starts_at)} rezervasyonunuz için sizi bekliyoruz. Yolda mısınız? ${place}`;
}
export function depositText(place: string, r: Reservation, note: string | null, site: string) {
  return `${hi(r)}, ${whenText(r)} için ${r.party} kişilik talebinizi aldık. Masanın kesinleşmesi için ${tl(r.deposit)} kapora rica ederiz; tutar hesabınızdan düşülür.${note ? " " + note : ""} Rezervasyonunuz: ${site}/d/${r.token} ${place}`;
}

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted">Telefon yok</span>;
  return <a className="btn wa" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

export function ResLine({ r, tables, back, children, buttons = true, showDay }: {
  r: Reservation; tables: Map<string, Table>; back: string; children?: React.ReactNode; buttons?: boolean; showDay?: boolean;
}) {
  const t = tableNames(r, tables);
  return (
    <li style={{ flexWrap: "wrap" }}>
      <span>
        <b>{showDay && `${fdate(r.day)} `}{localTime(r.starts_at)}</b> <Link href={`/app/rezervasyon/${r.id}`}>{guest(r)}</Link>{" "}
        <span className="muted">· {r.party} kişi · {t || "masa seçilmedi"}{r.occasion && ` · ${OCCASION[r.occasion]}`}</span>{" "}
        <StatusTag status={r.status} />{r.status === "planli" && r.confirmed_at && <> <span className="tag g">Geliyor</span></>}
      </span>
      <span className="btns" style={{ alignItems: "center" }}>
        {children}
        {buttons && <StatusButtons r={r} back={back} />}
      </span>
    </li>
  );
}
