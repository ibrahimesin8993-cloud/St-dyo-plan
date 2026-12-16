import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCenter, type Group } from "@/lib/center";
import { ATTEND, ENROLL, daysText, fdate, hhmm, isDate, tl, today, weekday } from "@/lib/util";
import { enroll, saveAttendance, setEnrollmentFee, updateGroup } from "../../actions";
import Flash from "../../Flash";
import { EnrollButtons, Tag, WaButton, msg } from "../../parts";
import GroupFields from "../GroupForm";

type Stu = { id: string; name: string; grade: string | null; parent_name: string | null; parent_phone: string | null };

export default async function Grup({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string; d?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, center } = await requireCenter();
  const t = today();
  const d = isDate(sp.d) && sp.d <= t ? sp.d : t;
  const [{ data: g }, { data: enr }, { data: att }, { data: log }, { data: all }, { data: history }] = await Promise.all([
    supabase.from("groups").select("*").eq("id", id).maybeSingle(),
    supabase.from("enrollments").select("id,student_id,status,monthly_fee,start_date").eq("group_id", id).order("created_at"),
    supabase.from("attendance").select("student_id,status").eq("group_id", id).eq("date", d),
    supabase.from("lesson_logs").select("topic,homework").eq("group_id", id).eq("date", d).maybeSingle(),
    supabase.from("students").select("id,name,grade,parent_name,parent_phone").neq("status", "ayrildi").order("name"),
    supabase.from("attendance").select("date,status").eq("group_id", id).order("date", { ascending: false }).limit(400),
  ]);
  if (!g) notFound();
  const group = g as Group;
  const here = `/app/gruplar/${id}`;
  const stu = new Map(((all ?? []) as Stu[]).map((s) => [s.id, s]));
  // Ayrılmış öğrencilerin adları için
  const missing = (enr ?? []).filter((e) => !stu.has(e.student_id)).map((e) => e.student_id);
  if (missing.length) {
    const { data: extra } = await supabase.from("students").select("id,name,grade,parent_name,parent_phone").in("id", missing);
    ((extra ?? []) as Stu[]).forEach((s) => stu.set(s.id, s));
  }
  const active = (enr ?? []).filter((e) => e.status === "aktif");
  const others = (enr ?? []).filter((e) => e.status !== "aktif");
  const inGroup = new Set((enr ?? []).filter((e) => e.status !== "ayrildi").map((e) => e.student_id));
  const candidates = ((all ?? []) as Stu[]).filter((s) => !inGroup.has(s.id));
  const marks = new Map((att ?? []).map((a) => [a.student_id, a.status]));
  const taken = marks.size > 0;
  const lessonDay = group.days.includes(weekday(d));
  const byDate = new Map<string, { n: number; yok: number }>();
  (history ?? []).forEach((h) => {
    const x = byDate.get(h.date) ?? { n: 0, yok: 0 };
    x.n++; if (h.status === "yok") x.yok++;
    byDate.set(h.date, x);
  });

  return (
    <>
      <Flash m={sp.m} />
      <p><Link href="/app/gruplar">← Gruplar</Link></p>
      <div className="row">
        <div>
          <h1 style={{ fontSize: 28 }}>{group.name}</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {daysText(group.days)} · {hhmm(group.start_time)}–{hhmm(group.end_time)}{group.teacher ? ` · ${group.teacher}` : ""}{group.subject ? ` · ${group.subject}` : ""} · {tl(group.monthly_fee)}/ay
          </p>
        </div>
        <span className="tag">{active.length}/{group.capacity} öğrenci</span>
      </div>

      <div className="box" id="yoklama">
        <div className="row" style={{ marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>Yoklama · {fdate(d, true)}{taken && <span className="tag g" style={{ marginLeft: 8 }}>alındı</span>}</h2>
          <form className="btns" style={{ alignItems: "center" }}>
            <input type="date" name="d" defaultValue={d} max={t} style={{ width: 170 }} />
            <button className="ghost">Göster</button>
          </form>
        </div>
        {!lessonDay && <p className="note">Bu grubun bu günde normalde dersi yok. Telafi dersi ise yine de yoklama alabilirsin.</p>}
        {active.length ? (
          <form action={saveAttendance}>
            <input type="hidden" name="group_id" value={id} />
            <input type="hidden" name="date" value={d} />
            <input type="hidden" name="back" value={`${here}?d=${d}`} />
            <ul className="list">
              {active.map((e) => {
                const s = stu.get(e.student_id);
                const cur = marks.get(e.student_id) ?? (taken ? "" : "var");
                return (
                  <li key={e.id} style={{ flexWrap: "wrap" }}>
                    <input type="hidden" name="student" value={e.student_id} />
                    <Link href={`/app/ogrenciler/${e.student_id}`}>{s?.name}</Link>
                    <span className="att">
                      {Object.entries(ATTEND).map(([k, [label]]) => (
                        <label key={k} className={"a-" + k}>
                          <input type="radio" name={"st_" + e.student_id} value={k} defaultChecked={cur === k} />
                          <span>{label}</span>
                        </label>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 10, marginTop: 12 }}>
              <label>İşlenen konu<input name="topic" defaultValue={log?.topic ?? ""} placeholder="Üslü sayılar" /></label>
              <label>Ödev<input name="homework" defaultValue={log?.homework ?? ""} placeholder="Test kitabı s. 40-45" /></label>
            </div>
            <button>Yoklamayı kaydet</button>
          </form>
        ) : <p className="muted">Grupta aktif öğrenci yok. Aşağıdan öğrenci ekle.</p>}
        {taken && (
          <>
            <h3 style={{ margin: "18px 0 6px", fontSize: 16 }}>Velilere bildir</h3>
            <ul className="list">
              {active.map((e) => {
                const s = stu.get(e.student_id);
                const st = marks.get(e.student_id);
                if (!s || !st) return null;
                const text = st === "yok" ? msg.absent(center.name, s.parent_name, s.name, d)
                  : st === "gec" ? msg.late(center.name, s.parent_name, s.name, d)
                  : log && (log.topic || log.homework) ? msg.homework(center.name, s.parent_name, s.name, d, log.topic, log.homework) : null;
                if (!text) return null;
                return (
                  <li key={e.id}>
                    <span>{s.name} <Tag map={ATTEND} value={st} /></span>
                    <WaButton phone={s.parent_phone} text={text} label={st === "yok" ? "Devamsızlık bildir" : st === "gec" ? "Geç kaldı bildir" : "Konu / ödev gönder"} />
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <div className="grid2">
        <div className="box">
          <h2>Öğrenciler</h2>
          <ul className="list">
            {[...active, ...others].map((e) => {
              const s = stu.get(e.student_id);
              return (
                <li key={e.id} style={{ flexWrap: "wrap", opacity: e.status === "ayrildi" ? 0.55 : 1 }}>
                  <span>
                    <Link href={`/app/ogrenciler/${e.student_id}`}>{s?.name ?? "Öğrenci"}</Link>
                    {s?.grade && <span className="muted"> · {s.grade}</span>} <Tag map={ENROLL} value={e.status} />
                  </span>
                  <span className="btns" style={{ alignItems: "center" }}>
                    <form action={setEnrollmentFee} className="btns" style={{ alignItems: "center" }}>
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="back" value={here} />
                      <input type="number" name="monthly_fee" min={0} defaultValue={Number(e.monthly_fee)} aria-label="Aylık ücret" style={{ width: 100, minHeight: 36, padding: 6 }} />
                      <button className="link">₺ kaydet</button>
                    </form>
                    <EnrollButtons id={e.id} status={e.status} back={here} />
                  </span>
                </li>
              );
            })}
            {!enr?.length && <li className="muted">Henüz öğrenci yok</li>}
          </ul>
          {candidates.length > 0 && active.length < group.capacity && (
            <form action={enroll} className="grid" style={{ marginTop: 12 }}>
              <input type="hidden" name="group_id" value={id} />
              <input type="hidden" name="back" value={here} />
              <label>Öğrenci ekle
                <select name="student_id" required>{candidates.map((s) => <option key={s.id} value={s.id}>{s.name}{s.grade ? ` (${s.grade})` : ""}</option>)}</select>
              </label>
              <label>Aylık ücret (₺)<input type="number" name="monthly_fee" min={0} defaultValue={Number(group.monthly_fee)} /></label>
              <button className="ghost">Gruba ekle</button>
            </form>
          )}
          {active.length >= group.capacity && <p className="muted">Kontenjan dolu.</p>}
          <p className="muted" style={{ marginTop: 10 }}><Link href={`/app/ogrenciler?g=${id}`}>+ Yeni öğrenci kaydı</Link></p>
        </div>
        <div className="box">
          <h2>Son yoklamalar</h2>
          <ul className="list">
            {[...byDate.entries()].slice(0, 10).map(([day, x]) => (
              <li key={day}>
                <Link href={`${here}?d=${day}#yoklama`}>{fdate(day, true)}</Link>
                <span>{x.n - x.yok}/{x.n} geldi {x.yok > 0 && <span className="tag r">{x.yok} yok</span>}</span>
              </li>
            ))}
            {!byDate.size && <li className="muted">Henüz yoklama alınmadı</li>}
          </ul>
        </div>
      </div>

      <details className="add">
        <summary className="btn ghost">Grubu düzenle</summary>
        <div className="box">
          <form action={updateGroup}>
            <input type="hidden" name="id" value={id} />
            <GroupFields g={group} />
            <label className="check"><input type="checkbox" name="active" defaultChecked={group.active} /><span>Grup aktif (kapatırsan programdan ve ön kayıt sayfasından kalkar)</span></label>
            <button>Kaydet</button>
          </form>
        </div>
      </details>
    </>
  );
}
