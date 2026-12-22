import Link from "next/link";
import { requireSchool, type Summary } from "@/lib/school";
import { addDays, at, fdate, isMinor, localTime, tl, today, docsFor } from "@/lib/util";
import Flash from "./Flash";
import { ExamLine, LessonLine, WaButton, msg, type Exam, type Lesson } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, school, office } = await requireSchool();
  const t = today();
  const [{ data: soon }, { data: students }, { data: teachers }, { data: cars }, { data: exams }, { data: sums }, { data: pays }] = await Promise.all([
    supabase.from("lessons").select("*").gte("starts_at", at(t, "00:00")).lt("starts_at", at(addDays(t, 2), "00:00")).order("starts_at"),
    supabase.from("students").select("id,name,phone,status,license,birth_date,guardian_name,created_at").in("status", ["aday", "aktif"]).order("created_at", { ascending: false }),
    supabase.from("instructors").select("id,name,active").order("sort").order("name"),
    supabase.from("vehicles").select("id,plate,inspection_until,insurance_until").eq("active", true),
    supabase.from("exams").select("*").eq("result", "bekliyor").lte("date", addDays(t, 14)).order("date").order("time"),
    supabase.from("student_summary").select("*").gt("overdue", 0).order("overdue", { ascending: false }),
    supabase.from("payments").select("amount").gte("date", t.slice(0, 8) + "01"),
  ]);
  const lessons = (soon ?? []) as Lesson[];
  // Dersi/borcu olan mezun ve ayrılan kursiyerlerin adları da gerekir
  const known = new Map((students ?? []).map((s) => [s.id, s]));
  const need = [...new Set([...lessons.map((l) => l.student_id), ...(sums ?? []).map((x) => x.student_id), ...(exams ?? []).map((e) => e.student_id)])].filter((id) => !known.has(id));
  const { data: rest } = need.length ? await supabase.from("students").select("id,name,phone").in("id", need.slice(0, 200)) : { data: [] };
  const people = new Map<string, { name: string; phone: string | null }>([...(students ?? []), ...(rest ?? [])].map((s) => [s.id, s]));
  const tn = new Map((teachers ?? []).map((x) => [x.id, x.name as string]));
  const vn = new Map((cars ?? []).map((x) => [x.id, x.plate as string]));
  const tomorrow0 = new Date(at(addDays(t, 1), "00:00")).getTime();
  const todays = lessons.filter((l) => new Date(l.starts_at).getTime() < tomorrow0 && l.status !== "iptal");
  const tomorrows = lessons.filter((l) => new Date(l.starts_at).getTime() >= tomorrow0 && l.status === "planli");
  const leads = (students ?? []).filter((s) => s.status === "aday");
  const active = (students ?? []).filter((s) => s.status === "aktif");
  const debts = (sums ?? []) as Summary[];
  // Evrakı eksik aktif kursiyerler
  let missing: { id: string; name: string; left: number }[] = [];
  if (office && active.length) {
    const { data } = await supabase.from("student_summary").select("student_id,docs").in("student_id", active.slice(0, 200).map((s) => s.id));
    const dn = new Map((data ?? []).map((x) => [x.student_id, x.docs as number]));
    missing = active.slice(0, 200).map((s) => ({ id: s.id, name: s.name, left: docsFor(isMinor(s)).length - (dn.get(s.id) ?? 0) })).filter((x) => x.left > 0);
  }
  const limit = addDays(t, 30);
  const carDue = (cars ?? []).flatMap((c) => ([["muayene", c.inspection_until], ["sigorta", c.insurance_until]] as const)
    .filter(([, d]) => d && d <= limit).map(([k, d]) => ({ plate: c.plate, k, d: d as string })));

  return (
    <>
      <Flash m={m} />
      <div className="kpis">
        <div className="kpi"><span>Bugün direksiyon dersi</span><b>{todays.filter((l) => l.status !== "gelmedi").length}</b></div>
        <div className="kpi"><span>Aktif kursiyer</span><b>{active.length}</b></div>
        {office && <>
          <div className="kpi"><span>Yeni ön kayıt</span><b>{leads.length}</b></div>
          <div className="kpi"><span>Bu ay tahsilat</span><b>{tl((pays ?? []).reduce((a, p) => a + Number(p.amount), 0))}</b></div>
          <div className="kpi"><span>Gecikmiş alacak</span><b>{tl(debts.reduce((a, d) => a + Number(d.overdue), 0))}</b></div>
        </>}
      </div>
      {office && !teachers?.some((x) => x.active) && <div className="note">Ders planlamak için önce <Link href="/app/tanimlar">Tanımlar</Link> sayfasından usta öğretici ve araç ekle.</div>}
      {office && carDue.length > 0 && (
        <div className="note warn">Araç takibi: {carDue.map((x) => `${x.plate} ${x.k} ${x.d < t ? "süresi doldu" : "bitişi"} (${fdate(x.d)})`).join(" · ")}</div>
      )}
      <div className="grid2">
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Bugün · {fdate(t, true)}</h2>
            <Link className="btn ghost" href="/app/takvim">Takvim</Link>
          </div>
          {todays.length ? (
            <ul className="list">{todays.map((l) => <LessonLine key={l.id} l={l} name={people.get(l.student_id)?.name} teacher={tn.get(l.instructor_id)} plate={vn.get(l.vehicle_id ?? "")} back="/app" />)}</ul>
          ) : <p className="muted">Bugün direksiyon dersi yok.</p>}
        </div>
        {office && leads.length > 0 && (
          <div className="box">
            <h2>Yeni ön kayıtlar · ara ve kaydı tamamla</h2>
            <ul className="list">
              {leads.slice(0, 15).map((s) => (
                <li key={s.id}>
                  <span><Link href={`/app/kursiyerler/${s.id}`}>{s.name}</Link> <span className="muted">· {s.license} sınıfı · {new Date(s.created_at).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short" })}</span></span>
                  <WaButton phone={s.phone} text={msg.hello(school.name, s.name)} label="Yaz" />
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="box">
          <h2>Yarın · ders hatırlat</h2>
          {tomorrows.length ? (
            <ul className="list">
              {tomorrows.map((l) => {
                const p = people.get(l.student_id);
                return (
                  <li key={l.id}>
                    <span><b>{localTime(l.starts_at)}</b> <Link href={`/app/ders/${l.id}`}>{p?.name}</Link> <span className="muted">· {tn.get(l.instructor_id)}</span></span>
                    <WaButton phone={p?.phone} text={msg.lesson(school.name, p?.name ?? "", l, tn.get(l.instructor_id) ?? "", vn.get(l.vehicle_id ?? ""))} label="Hatırlat" />
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">Yarın için planlı ders yok.</p>}
        </div>
        <div className="box">
          <h2>Yaklaşan sınavlar (14 gün)</h2>
          {exams?.length ? (
            <ul className="list">
              {(exams as Exam[]).map((e) => {
                const p = people.get(e.student_id);
                return (
                  <ExamLine key={e.id} e={e} name={p?.name} back="/app" buttons={office && e.date <= t}>
                    {e.date >= t && <WaButton phone={p?.phone} text={msg.exam(school.name, p?.name ?? "", e)} label="Hatırlat" />}
                  </ExamLine>
                );
              })}
            </ul>
          ) : <p className="muted">Yakında sınav yok.</p>}
        </div>
        {office && (
          <>
            <div className="box">
              <h2>Geciken taksitler</h2>
              {debts.length ? (
                <ul className="list">
                  {debts.slice(0, 12).map((d) => {
                    const p = people.get(d.student_id);
                    return (
                      <li key={d.student_id}>
                        <span><Link href={`/app/kursiyerler/${d.student_id}`}>{p?.name}</Link> <span className="tag r">{tl(d.overdue)}</span></span>
                        <WaButton phone={p?.phone} text={msg.debt(school.name, p?.name ?? "", Number(d.overdue))} label="Hatırlat" />
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="muted">Geciken ödeme yok.</p>}
            </div>
            <div className="box">
              <h2>Evrakı eksik kursiyerler</h2>
              {missing.length ? (
                <ul className="list">
                  {missing.slice(0, 12).map((x) => <li key={x.id}><Link href={`/app/kursiyerler/${x.id}`}>{x.name}</Link><span className="tag w">{x.left} eksik</span></li>)}
                </ul>
              ) : <p className="muted">Tüm aktif kursiyerlerin evrakı tamam.</p>}
            </div>
          </>
        )}
      </div>
    </>
  );
}
