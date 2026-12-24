import Link from "next/link";
import { requireSchool } from "@/lib/school";
import { SHORT_DAYS, addDays, at, fdate, hourLabel, isDate, isTime, localTime, tl, today, weekday } from "@/lib/util";
import { addLesson } from "../actions";
import Flash from "../Flash";
import type { Lesson } from "../parts";
import LessonForm from "./LessonForm";

export default async function Takvim({ searchParams }: { searchParams: Promise<{ m?: string; d?: string; t?: string; u?: string; k?: string }> }) {
  const sp = await searchParams;
  const { supabase, school } = await requireSchool();
  const t = today();
  const d = isDate(sp.d) ? sp.d : t;
  const [{ data: rows }, { data: students }, { data: instructors }, { data: vehicles }] = await Promise.all([
    supabase.from("lessons").select("*").gte("starts_at", at(d, "00:00")).lt("starts_at", at(addDays(d, 1), "00:00")).order("starts_at"),
    supabase.from("students").select("id,name,license,status").eq("status", "aktif").order("name"),
    supabase.from("instructors").select("id,name,vehicle_id,active").order("sort").order("name"),
    supabase.from("vehicles").select("id,plate,gearbox,active").order("plate"),
  ]);
  const list = (rows ?? []) as Lesson[];
  // Listede olmayan (mezun / ayrılmış) kursiyerlerin adları
  const names = new Map((students ?? []).map((x) => [x.id, x.name as string]));
  const need = [...new Set(list.map((l) => l.student_id))].filter((id) => !names.has(id));
  if (need.length) {
    const { data } = await supabase.from("students").select("id,name").in("id", need);
    (data ?? []).forEach((x) => names.set(x.id, x.name));
  }
  const plates = new Map((vehicles ?? []).map((v) => [v.id, v.plate as string]));
  const I = (instructors ?? []).filter((x) => x.active || list.some((l) => l.instructor_id === x.id));
  const live = list.filter((l) => l.status === "planli" || l.status === "geldi");
  // Çalışma saatleri dışında ders varsa takvim o saati de gösterir
  const hs = list.map((l) => Number(localTime(l.starts_at).slice(0, 2)));
  const from = Math.min(school.open_from, ...hs), to = Math.max(school.open_to, ...hs.map((h) => h + 1));
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const closed = !school.work_days.includes(weekday(d));
  const here = `/app/takvim?d=${d}`;
  const start = weekday(d);
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{fdate(d, true)}{closed && <span className="muted" style={{ fontSize: 16 }}> · kapalı gün</span>}</h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(d, -7)}`}>← Önceki hafta</Link>
          <Link className="btn ghost" href="/app/takvim">Bugün</Link>
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(d, 7)}`}>Sonraki hafta →</Link>
        </div>
      </div>
      <div className="chips">
        {[...Array(7)].map((_, i) => {
          const x = addDays(d, i - start);
          return <Link key={x} className={x === d ? "on" : ""} href={`/app/takvim?d=${x}`}>{SHORT_DAYS[i]} {fdate(x)}</Link>;
        })}
      </div>
      <p className="muted" style={{ marginTop: -4 }}>{live.length} ders · her ders 50 dakika, bir kursiyere günde en fazla 2 ders</p>
      {!I.length ? (
        <div className="note">Takvimi kullanmak için önce <Link href="/app/tanimlar">usta öğretici ekle</Link>.</div>
      ) : (
        <>
          <details className="add" open={!!(sp.u || sp.k)}>
            <summary className="btn">+ Yeni ders</summary>
            <div className="box">
              {students?.length ? (
                <LessonForm
                  key={`${d}${sp.t}${sp.u}`}
                  action={addLesson} back={here} date={d} time={isTime(sp.t) ? sp.t : hourLabel(school.open_from)}
                  instructorId={sp.u ?? ""} studentId={sp.k ?? ""}
                  students={students.map((x) => ({ id: x.id, label: `${x.name} (${x.license})` }))}
                  instructors={I.filter((x) => x.active).map((x) => ({ id: x.id, name: x.name, vehicle_id: x.vehicle_id }))}
                  vehicles={(vehicles ?? []).filter((v) => v.active).map((v) => ({ id: v.id, label: `${v.plate} · ${v.gearbox}` }))}
                  extraPrice={tl(school.extra_price)}
                />
              ) : <p className="muted">Önce <Link href="/app/kursiyerler">kursiyer ekle</Link>.</p>}
            </div>
          </details>
          <div className="box scroll" style={{ padding: 0 }}>
            <table className="grid-day" style={{ minWidth: 70 + I.length * 170 }}>
              <thead><tr><th style={{ width: 70 }}>Saat</th>{I.map((x) => <th key={x.id}>{x.name}</th>)}</tr></thead>
              <tbody>
                {hours.map((h) => {
                  const a = new Date(at(d, hourLabel(h))).getTime(), b = a + 3600_000;
                  return (
                    <tr key={h}>
                      <th>{hourLabel(h)}</th>
                      {I.map((x) => {
                        const cell = list.filter((l) => l.instructor_id === x.id && new Date(l.starts_at).getTime() >= a && new Date(l.starts_at).getTime() < b);
                        const busy = live.some((l) => l.instructor_id === x.id && new Date(l.starts_at).getTime() < a + 50 * 60_000 && new Date(l.ends_at).getTime() > a);
                        return (
                          <td key={x.id}>
                            {cell.map((l) => (
                              <Link key={l.id} href={`/app/ders/${l.id}`} className={`appt ${l.status}`}>
                                <b>{localTime(l.starts_at)} {names.get(l.student_id)}</b>
                                <span>{[plates.get(l.vehicle_id ?? ""), l.kind === "ilave" && "ilave", l.night && "gece", l.status === "geldi" && "yapıldı", l.status === "gelmedi" && "gelmedi", l.status === "iptal" && "iptal"].filter(Boolean).join(" · ")}</span>
                              </Link>
                            ))}
                            {!busy && !closed && x.active && <Link className="free" href={`/app/takvim?d=${d}&u=${x.id}&t=${hourLabel(h)}`}>+ boş</Link>}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
