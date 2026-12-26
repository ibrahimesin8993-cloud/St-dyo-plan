import Link from "next/link";
import { confirmDeposit, setStatus } from "./actions";
import type { Reservation, Room } from "@/lib/inn";
import { STATUS, fdate, people, stamp, stay, tl, today, waLink } from "@/lib/util";

export const guestName = (r: Pick<Reservation, "customers" | "guest_name" | "status" | "note">) => r.customers?.name ?? r.guest_name ?? (r.status === "kapali" ? r.note || "Kapalı" : "Misafir");

/** Rezervasyonun oda adları: "101 + 102" */
export function roomNames(r: Reservation, rooms: Map<string, Room>) {
  return r.reservation_rooms.map((t) => rooms.get(t.room_id)?.name).filter(Boolean).sort((a, b) => a!.localeCompare(b!, "tr", { numeric: true })).join(" + ");
}

/** Kapora bekleme süresi dolmuş talep: oda yeniden satışa açıktır */
export const expired = (r: Pick<Reservation, "status" | "hold_until">) => r.status === "talep" && !!r.hold_until && new Date(r.hold_until).getTime() < Date.now();

export function StatusTag({ r }: { r: Pick<Reservation, "status" | "hold_until"> }) {
  if (expired(r)) return <span className="tag r">Kapora süresi doldu</span>;
  const [t, c] = STATUS[r.status] ?? [r.status, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}

/** Durum değiştirme düğmeleri: her durumda yalnızca mantıklı sonraki adımlar. Çıkış, hesap görülerek rezervasyon sayfasında yapılır. */
export function StatusButtons({ r, back }: { r: Reservation; back: string }) {
  const started = r.check_in <= today();
  const opts: [string, string][] =
    r.status === "talep" ? [["iptal", "Reddet"]]
    : r.status === "onayli" ? (started ? [["iceride", "Giriş yap"], ["gelmedi", "Gelmedi"]] : [["iptal", "İptal et"]])
    : r.status === "iceride" ? [["onayli", "Girişi geri al"]]
    : r.status === "cikti" ? [["iceride", "Çıkışı geri al"]]
    : r.status === "kapali" ? []
    : [["onayli", "Geri al"]];
  return (
    <span className="btns">
      {r.status === "talep" && <ConfirmButton r={r} back={back} />}
      {opts.map(([st, label]) => (
        <form key={st} action={setStatus} className="inline">
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="status" value={st} />
          <input type="hidden" name="back" value={back} />
          <button className={st === "iceride" && r.status === "onayli" ? "small" : ["iptal", "gelmedi"].includes(st) ? "danger" : "link"}>{label}</button>
        </form>
      ))}
    </span>
  );
}

/** Talep: kapora geldiyse kaydet, rezervasyonu onayla */
export function ConfirmButton({ r, back }: { r: Reservation; back: string }) {
  return (
    <form action={confirmDeposit} className="inline">
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="method" value="Havale" />
      <input type="hidden" name="back" value={back} />
      <button className="small">{Number(r.deposit) > 0 ? `${tl(r.deposit)} kapora geldi, onayla` : "Onayla"}</button>
    </form>
  );
}

const hi = (r: Reservation) => `Merhaba ${guestName(r).split(" ")[0]}`;
export function depositText(place: string, r: Reservation, note: string | null, site: string) {
  return `${hi(r)}, ${stay(r.check_in, r.check_out)} konaklama talebinizi aldık. Toplam ${tl(r.price)}. Odanın kesinleşmesi için ${tl(r.deposit)} kapora rica ederiz${r.hold_until ? `; oda ${stamp(r.hold_until)} saatine kadar sizin için tutuluyor` : ""}.${note ? " " + note : ""} Rezervasyonunuz: ${site}/d/${r.token} ${place}`;
}
export function arrivalText(place: string, r: Reservation, time: string, site: string) {
  return `${hi(r)}, ${fdate(r.check_in, true)} sizi bekliyoruz. Odanız saat ${time.slice(0, 5)} itibarıyla hazır. Kapıda beklememeniz için konaklayanların bilgilerini ve yol tarifini buradan tamamlayabilirsiniz: ${site}/d/${r.token} ${place}`;
}
export function thanksText(place: string, r: Reservation) {
  return `${hi(r)}, bizi tercih ettiğiniz için teşekkür ederiz. Yorumunuz bize çok yardımcı olur, yeniden bekleriz. ${place}`;
}

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted">Telefon yok</span>;
  return <a className="btn wa small" href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

export function ResLine({ r, rooms, back, children, buttons = true, dates = true }: {
  r: Reservation; rooms: Map<string, Room>; back: string; children?: React.ReactNode; buttons?: boolean; dates?: boolean;
}) {
  return (
    <li>
      <span>
        <Link href={`/app/rezervasyon/${r.id}`}><b>{guestName(r)}</b></Link> <span className="muted">{roomNames(r, rooms) || "oda seçilmedi"} · {dates && `${stay(r.check_in, r.check_out)} · `}{people(r)}{r.arrival && ` · varış ${r.arrival}`}</span>{" "}
        {(r.status !== "onayli" || !dates) && <StatusTag r={r} />}
      </span>
      <span className="btns" style={{ alignItems: "center" }}>
        {children}
        {buttons && <StatusButtons r={r} back={back} />}
      </span>
    </li>
  );
}
