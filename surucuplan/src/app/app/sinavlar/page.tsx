import Link from "next/link";
import { requireOffice, type Summary } from "@/lib/school";
import { EXAM, EXAM_RIGHTS, addDays, fdate, today } from "@/lib/util";
import { addExams } from "../actions";
import Flash from "../Flash";
import { ExamLine, WaButton, msg, type Exam } from "../parts";

export default async function Sinavlar({ searchParams }: { searchParams: Promise<{ m?: string; tur?: string }> }) {
  const sp = await searchParams;
  const { supabase, school } = await requireOffice();
  const tur = sp.tur === "direksiyon" ? "direksiyon" : "teorik";
  const t = today();
  const [{ data: pending }, { data: past }, { data: students }] = await Promise.all([
    supabase.from("exams").select("*").eq("result", "bekliyor").order("date").order("time"),
    supabase.from("exams").select("*").neq("result", "bekliyor").gte("date", addDays(t, -90)).order("date", { ascending: false }).limit(200),
    supabase.from("students").select("id,name,phone,license,term,drive_hours").eq("status", "aktif").order("name"),
  ]);
  const P = (pending ?? []) as Exam[], R = (past ?? []) as Exam[];
  const S = students ?? [];
  const people = new Map<string, { name: string; phone: string | null }>(S.map((s) => [s.id, s]));
  const need = [...new Set([...P, ...R].map((e) => e.student_id))].filter((id) => !people.has(id));
  if (need.length) {
    const { data } = await supabase.from("students").select("id,name,phone").in("id", need);
    (data ?? []).forEach((x) => people.set(x.id, x));
  }
  const { data: sums } = await supabase.from("student_summary").select("student_id,done,theory_passed,drive_passed,theory_used,drive_used");
  const sm = new Map(((sums ?? []) as Summary[]).map((x) => [x.student_id, x]));
  const waiting = new Set(P.filter((e) => e.kind === tur).map((e) => e.student_id));
  // Teorik: henüz geçmemiş. Direksiyon: teoriği geçmiş, direksiyonu geçmemiş.
  const eligible = S.filter((s) => {
    const x = sm.get(s.id);
    if (waiting.has(s.id)) return false;
    return tur === "teorik" ? !x?.theory_passed : !!x?.theory_passed && !x?.drive_passed;
  });
  const groups = [...new Set(P.map((e) => `${e.date}|${e.kind}`))];
  const decided = R.filter((e) => e.kind === "direksiyon");
  const theory = R.filter((e) => e.kind === "teorik");
  const rate = (l: Exam[]) => (l.length ? `%${Math.round((l.filter((e) => e.result === "gecti").length / l.length) * 100)}` : "–");
  return (
    <>
      <Flash m={sp.m} />
      <h1 style={{ fontSize: 26, marginBottom: 14 }}>Sınavlar</h1>
      <div className="kpis">
        <div className="kpi"><span>Bekleyen sınav</span><b>{P.length}</b></div>
        <div className="kpi"><span>Teorik başarı (90 gün)</span><b>{rate(theory)}</b></div>
        <div className="kpi"><span>Direksiyon başarı (90 gün)</span><b>{rate(decided)}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Sınava kursiyer yaz</h2>
          <div className="chips">{Object.entries(EXAM).map(([k, v]) => <Link key={k} className={k === tur ? "on" : ""} href={`/app/sinavlar?tur=${k}`}>{v}</Link>)}</div>
          <form action={addExams} key={tur}>
            <input type="hidden" name="kind" value={tur} />
            <input type="hidden" name="back" value={`/app/sinavlar?tur=${tur}`} />
            <div className="fields">
              <label>Tarih<input type="date" name="date" required /></label>
              <label>Saat<input type="time" name="time" /></label>
              <label>Yer<input name="place" placeholder="Sınav merkezi / güzergâh" /></label>
            </div>
            <div style={{ maxHeight: 320, overflowY: "auto", margin: "4px 0 12px" }}>
              {eligible.map((s) => {
                const x = sm.get(s.id);
                const used = (tur === "teorik" ? x?.theory_used : x?.drive_used) ?? 0;
                return (
                  <label key={s.id} className="check">
                    <input type="checkbox" name="students" value={s.id} />
                    <span>
                      <b style={{ color: "var(--ink)" }}>{s.name}</b> · {s.license}{s.term ? ` · ${s.term}` : ""}
                      {used > 0 && ` · ${used} / ${EXAM_RIGHTS} hak kullandı`}
                      {tur === "direksiyon" && ` · ${x?.done ?? 0} / ${s.drive_hours} ders`}
                      {tur === "direksiyon" && (x?.done ?? 0) < s.drive_hours && <span className="tag w" style={{ marginLeft: 6 }}>dersi eksik</span>}
                    </span>
                  </label>
                );
              })}
              {!eligible.length && <p className="muted">{tur === "teorik" ? "Teorik sınavı bekleyen aktif kursiyer yok." : "Teorik sınavı geçmiş, direksiyon sınavı bekleyen kursiyer yok."}</p>}
            </div>
            {eligible.length > 0 && <button>Seçilenleri sınava yaz</button>}
          </form>
        </div>
        <div>
          {groups.map((g) => {
            const [date, kind] = g.split("|");
            const list = P.filter((e) => e.date === date && e.kind === kind);
            return (
              <div className="box" key={g}>
                <h2>{fdate(date, true)} · {EXAM[kind]} <span className="muted">({list.length})</span></h2>
                <ul className="list">
                  {list.map((e) => {
                    const p = people.get(e.student_id);
                    return (
                      <ExamLine key={e.id} e={e} name={p?.name} back={`/app/sinavlar?tur=${tur}`} buttons={date <= t}>
                        {date >= t && <WaButton phone={p?.phone} text={msg.exam(school.name, p?.name ?? "", e)} label="Hatırlat" />}
                      </ExamLine>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {!groups.length && <div className="box"><p className="muted">Bekleyen sınav yok.</p></div>}
          <div className="box">
            <h2>Sonuçlananlar (son 90 gün)</h2>
            <ul className="list">
              {R.slice(0, 40).map((e) => <ExamLine key={e.id} e={e} name={people.get(e.student_id)?.name} back={`/app/sinavlar?tur=${tur}`} />)}
              {!R.length && <li className="muted">Henüz sonuç yok</li>}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
