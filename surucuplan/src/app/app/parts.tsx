import Link from "next/link";
import { setExam, setLesson } from "./actions";
import { EXAM, LESSON, RESULT, fdate, hhmm, localDate, localTime, tl, waLink } from "@/lib/util";

export type Lesson = {
  id: string; student_id: string; instructor_id: string; vehicle_id: string | null; starts_at: string; ends_at: string;
  kind: string; night: boolean; price: number; status: string; note: string | null;
};
export type Exam = { id: string; student_id: string; kind: string; date: string; time: string | null; place: string | null; result: string };

export function Tag({ map, value }: { map: Record<string, [string, string]>; value: string }) {
  const [t, c] = map[value] ?? [value, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}

const first = (name?: string | null) => (name ?? "").trim().split(" ")[0];

/** WhatsApp mesaj şablonları */
export const msg = {
  lesson: (school: string, name: string, l: Lesson, teacher: string, plate?: string) =>
    `Merhaba ${first(name)}, ${fdate(localDate(l.starts_at), true)} saat ${localTime(l.starts_at)} direksiyon dersinizi hatırlatırız. Usta öğretici: ${teacher}${plate ? `, araç: ${plate}` : ""}. Gelemeyecekseniz lütfen önceden haber verin. ${school}`,
  exam: (school: string, name: string, e: Exam) =>
    `Merhaba ${first(name)}, ${EXAM[e.kind].toLocaleLowerCase("tr-TR")} sınavınız ${fdate(e.date, true)}${e.time ? ` saat ${hhmm(e.time)}` : ""}${e.place ? `, ${e.place}` : ""}. Kimliğinizi yanınıza almayı unutmayın. Başarılar! ${school}`,
  debt: (school: string, name: string, amount: number) =>
    `Merhaba ${first(name)}, sürücü kursu ödemenizde vadesi geçmiş ${tl(amount)} görünüyor. Ödediyseniz bu mesajı dikkate almayın. ${school}`,
  link: (school: string, name: string, url: string) =>
    `Merhaba ${first(name)}, direksiyon derslerinizi, sınav tarihlerinizi ve taksitlerinizi bu sayfadan takip edebilirsiniz (size özeldir, paylaşmayın): ${url} ${school}`,
  hello: (school: string, name: string) => `Merhaba ${first(name)}, ${school} ön kaydınız için yazıyoruz. `,
};

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted" title="Telefon numarası yok">Telefon yok</span>;
  return <a className="btn wa" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

export function LessonButtons({ l, back }: { l: Pick<Lesson, "id" | "status">; back: string }) {
  const opts: [string, string][] = l.status === "planli" ? [["geldi", "Yapıldı"], ["gelmedi", "Gelmedi"], ["iptal", "İptal"]] : [["planli", "Planlıya al"]];
  return (
    <span className="btns">
      {opts.map(([st, label]) => (
        <form key={st} action={setLesson} className="inline">
          <input type="hidden" name="id" value={l.id} />
          <input type="hidden" name="status" value={st} />
          <input type="hidden" name="back" value={back} />
          <button className={st === "iptal" || st === "gelmedi" ? "danger" : "link"}>{label}</button>
        </form>
      ))}
    </span>
  );
}

export function ExamButtons({ e, back }: { e: Exam; back: string }) {
  const opts: [string, string][] = e.result === "bekliyor" ? [["gecti", "Geçti"], ["kaldi", "Kaldı"], ["girmedi", "Girmedi"]] : [["bekliyor", "Geri al"]];
  return (
    <span className="btns">
      {opts.map(([r, label]) => (
        <form key={r} action={setExam} className="inline">
          <input type="hidden" name="id" value={e.id} />
          <input type="hidden" name="result" value={r} />
          <input type="hidden" name="back" value={back} />
          <button className={r === "kaldi" || r === "girmedi" ? "danger" : "link"}>{label}</button>
        </form>
      ))}
    </span>
  );
}

export function LessonLine({ l, name, teacher, plate, back }: { l: Lesson; name?: string; teacher?: string; plate?: string; back: string }) {
  return (
    <li style={{ flexWrap: "wrap" }}>
      <span>
        <b>{localTime(l.starts_at)}</b> <Link href={`/app/ders/${l.id}`}>{name ?? "Kursiyer"}</Link>{" "}
        <span className="muted">· {teacher}{plate ? ` · ${plate}` : ""}{l.kind === "ilave" ? " · ilave" : ""}{l.night ? " · gece" : ""}</span> <Tag map={LESSON} value={l.status} />
      </span>
      <LessonButtons l={l} back={back} />
    </li>
  );
}

export function ExamLine({ e, name, back, buttons = true, children }: { e: Exam; name?: string; back: string; buttons?: boolean; children?: React.ReactNode }) {
  return (
    <li style={{ flexWrap: "wrap" }}>
      <span>
        <b>{fdate(e.date)}{e.time ? ` ${hhmm(e.time)}` : ""}</b>{" "}
        {name && <Link href={`/app/kursiyerler/${e.student_id}`}>{name}</Link>}{" "}
        <span className="muted">· {EXAM[e.kind]}{e.place ? ` · ${e.place}` : ""}</span> <Tag map={RESULT} value={e.result} />
      </span>
      <span className="btns" style={{ alignItems: "center" }}>{children}{buttons && <ExamButtons e={e} back={back} />}</span>
    </li>
  );
}
