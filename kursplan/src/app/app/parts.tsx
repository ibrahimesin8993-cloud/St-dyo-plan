import { setEnrollment } from "./actions";
import { fdate, tl, waLink } from "@/lib/util";

export function Tag({ map, value }: { map: Record<string, [string, string]>; value: string }) {
  const [t, c] = map[value] ?? [value, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted" title="Veli telefonu yok">Telefon yok</span>;
  return <a className="btn wa" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

/** Ön kayıt talebini onayla / reddet ya da öğrenciyi gruptan çıkar */
export function EnrollButtons({ id, status, back }: { id: string; status: string; back: string }) {
  const opts: [string, string][] =
    status === "talep" ? [["aktif", "Onayla"], ["sil", "Reddet"]]
    : status === "aktif" ? [["ayrildi", "Gruptan çıkar"]]
    : [["aktif", "Yeniden kaydet"]];
  return (
    <span className="btns">
      {opts.map(([st, label]) => (
        <form key={st} action={setEnrollment} className="inline">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={st} />
          <input type="hidden" name="back" value={back} />
          <button className={st === "sil" || st === "ayrildi" ? "danger" : "link"}>{label}</button>
        </form>
      ))}
    </span>
  );
}

const first = (name?: string | null) => (name ?? "").split(" ")[0];

export const msg = {
  absent: (center: string, parent: string | null, student: string, date: string) =>
    `Merhaba ${first(parent) || "Sayın Veli"}, ${student} bugün (${fdate(date, true)}) derse katılmadı. Bilginize sunarız. ${center}`,
  late: (center: string, parent: string | null, student: string, date: string) =>
    `Merhaba ${first(parent) || "Sayın Veli"}, ${student} bugün (${fdate(date, true)}) derse geç katıldı. Bilginize sunarız. ${center}`,
  debt: (center: string, parent: string | null, student: string, amount: number) =>
    `Merhaba ${first(parent) || "Sayın Veli"}, ${student} için vadesi gelmiş ${tl(amount)} ödemeniz bulunmaktadır. Bilginize sunar, iyi günler dileriz. ${center}`,
  homework: (center: string, parent: string | null, student: string, date: string, topic?: string | null, hw?: string | null) =>
    `Merhaba ${first(parent) || "Sayın Veli"}, ${fdate(date, true)} dersinde ${topic ? `"${topic}" konusu işlendi.` : "ders yapıldı."}${hw ? ` Ödev: ${hw}.` : ""} ${student} için bilginize. ${center}`,
  enrolled: (center: string, parent: string | null, student: string, group: string) =>
    `Merhaba ${first(parent) || "Sayın Veli"}, ${student} için "${group}" grubuna ön kayıt talebiniz onaylandı. Görüşmek üzere! ${center}`,
};

type Inst = { student_id: string; amount: number | string; due_date: string };
type Pay = { student_id: string; amount: number | string };

/** Öğrenci bazında: vadesi gelmiş borç - ödenen = bakiye (pozitifse gecikmiş borç) */
export function balances(inst: Inst[], pays: Pay[], until: string) {
  const m = new Map<string, number>();
  inst.forEach((i) => i.due_date <= until && m.set(i.student_id, (m.get(i.student_id) || 0) + Number(i.amount)));
  pays.forEach((p) => m.set(p.student_id, (m.get(p.student_id) || 0) - Number(p.amount)));
  return m;
}
