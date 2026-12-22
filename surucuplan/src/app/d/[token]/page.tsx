import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EXAM, RESULT, docsFor, fdate, hhmm, localDate, localTime, tl } from "@/lib/util";

type Pub = {
  name: string; license: string; status: string; drive_hours: number; school: string; school_phone: string | null; minor: boolean;
  done: number; total: number; paid: number; overdue: number; docs: string[];
  lessons: { starts_at: string; ends_at: string; instructor: string; plate: string | null }[];
  exams: { kind: string; date: string; time: string | null; place: string | null; result: string }[];
  installments: { due_date: string; amount: number }[];
};

export const metadata = { title: "Kursiyer bilgi sayfası", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

/** Kursiyerin kendi sayfası: giriş istemez, bağlantı tahmin edilemez ve büro tarafından yenilenebilir. */
export default async function KursiyerSayfasi({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_student", { p_token: token });
  if (!data) notFound();
  const c = data as Pub;
  const missing = docsFor(c.minor).filter(([k]) => !c.docs.includes(k));
  const left = Number(c.total) - Number(c.paid);
  // Ödenen tutar en eski taksitlere sayılır; kalan ilk vadeyi göster
  let pool = Number(c.paid);
  const next = c.installments.find((i) => (pool -= Number(i.amount)) < 0);
  return (
    <div className="auth" style={{ maxWidth: 680 }}>
      <p className="muted" style={{ margin: 0 }}>{c.school}</p>
      <h1>{c.name}</h1>
      <p className="muted">{c.license} sınıfı{c.school_phone && <> · Kurs telefonu: <a href={`tel:${c.school_phone.replace(/[^0-9+]/g, "")}`}>{c.school_phone}</a></>}</p>
      {c.status === "mezun" && <p className="note"><b>Tebrikler, sınavlarını tamamladın!</b></p>}
      <h3 style={{ margin: "20px 0 4px" }}>Direksiyon dersleri</h3>
      <div className="prog"><i style={{ width: `${c.drive_hours ? Math.min(100, (c.done / c.drive_hours) * 100) : 0}%` }} /></div>
      <p className="muted" style={{ marginTop: 0 }}>{c.drive_hours} dersin {c.done} tanesi tamamlandı</p>
      <ul className="list">
        {c.lessons.map((l) => (
          <li key={l.starts_at}><b>{fdate(localDate(l.starts_at), true)} {localTime(l.starts_at)}</b><span className="muted">{l.instructor}{l.plate ? ` · ${l.plate}` : ""}</span></li>
        ))}
        {!c.lessons.length && <li className="muted">Planlı dersin yok.</li>}
      </ul>
      <h3 style={{ margin: "20px 0 4px" }}>Sınavlar</h3>
      <ul className="list">
        {c.exams.map((e, i) => (
          <li key={i}><span><b>{fdate(e.date, true)}{e.time ? ` ${hhmm(e.time)}` : ""}</b> <span className="muted">· {EXAM[e.kind]}{e.place ? ` · ${e.place}` : ""}</span></span><span className={`tag ${RESULT[e.result]?.[1]}`}>{RESULT[e.result]?.[0]}</span></li>
        ))}
        {!c.exams.length && <li className="muted">Henüz sınav tarihin yok.</li>}
      </ul>
      {missing.length > 0 && c.status !== "mezun" && (
        <>
          <h3 style={{ margin: "20px 0 4px" }}>Eksik evrak</h3>
          <p>{missing.map(([, v]) => v).join(", ")}</p>
        </>
      )}
      <h3 style={{ margin: "20px 0 4px" }}>Ödeme</h3>
      <p>
        {left > 0 ? <>Kalan ödemen <b>{tl(left)}</b>.{next && <> Ödenmemiş ilk vade: {fdate(next.due_date, true)}.</>}</> : "Ödenmemiş borcun yok."}
        {Number(c.overdue) > 0 && <span style={{ color: "var(--bad)" }}> {tl(c.overdue)} vadesi geçmiş.</span>}
      </p>
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>Bu sayfa sana özeldir, bağlantıyı paylaşma. · <Link href="/yasal/kursiyer">Aydınlatma metni</Link></p>
    </div>
  );
}
