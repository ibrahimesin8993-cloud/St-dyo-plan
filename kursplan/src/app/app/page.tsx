import Link from "next/link";
import { requireCenter, type Group } from "@/lib/center";
import { addDays, fdate, hhmm, tl, today, weekday } from "@/lib/util";
import Flash from "./Flash";
import { EnrollButtons, WaButton, balances, msg } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, center } = await requireCenter();
  const t = today();
  const monthStart = t.slice(0, 8) + "01";
  const [{ data: groups }, { data: students }, { data: enr }, { data: att }, { data: inst }, { data: pays }] = await Promise.all([
    supabase.from("groups").select("*").eq("active", true).order("start_time"),
    supabase.from("students").select("id,name,parent_name,parent_phone,status"),
    supabase.from("enrollments").select("id,student_id,group_id,status,created_at").in("status", ["talep", "aktif"]),
    supabase.from("attendance").select("group_id,student_id,date,status").gte("date", addDays(t, -30)),
    supabase.from("installments").select("student_id,amount,due_date").lte("due_date", t),
    supabase.from("payments").select("student_id,amount,date"),
  ]);
  const st = new Map((students ?? []).map((x) => [x.id, x]));
  const gr = new Map(((groups ?? []) as Group[]).map((g) => [g.id, g]));
  const wd = weekday(t);
  const todays = ((groups ?? []) as Group[]).filter((g) => g.days.includes(wd));
  const pending = (enr ?? []).filter((e) => e.status === "talep");
  const activeCount = (students ?? []).filter((x) => x.status === "aktif").length;
  const income = (pays ?? []).filter((p) => p.date >= monthStart).reduce((a, p) => a + Number(p.amount), 0);
  const debts = [...balances(inst ?? [], pays ?? [], t).entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const a30 = att ?? [];
  const absentRate = a30.length ? Math.round((a30.filter((x) => x.status === "yok").length / a30.length) * 100) : 0;
  const todayAtt = a30.filter((x) => x.date === t);
  const absentToday = todayAtt.filter((x) => x.status === "yok");
  const taken = new Set(todayAtt.map((x) => x.group_id));
  const counts = new Map<string, number>();
  (enr ?? []).forEach((e) => e.status === "aktif" && counts.set(e.group_id, (counts.get(e.group_id) || 0) + 1));

  return (
    <>
      <Flash m={m} />
      <div className="kpis">
        <div className="kpi"><span>Aktif öğrenci</span><b>{activeCount}</b></div>
        <div className="kpi"><span>Bugünkü ders</span><b>{todays.length}</b></div>
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(income)}</b></div>
        <div className="kpi"><span>Gecikmiş alacak</span><b>{tl(debts.reduce((a, d) => a + d[1], 0))}</b></div>
        <div className="kpi"><span>Devamsızlık (30 gün)</span><b>%{absentRate}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Bugün · {fdate(t, true)}</h2>
            <Link className="btn ghost" href="/app/gruplar">+ Grup</Link>
          </div>
          {todays.length ? (
            <ul className="list">
              {todays.map((g) => (
                <li key={g.id}>
                  <span><b>{hhmm(g.start_time)}</b> <Link href={`/app/gruplar/${g.id}`}>{g.name}</Link> <span className="muted">· {counts.get(g.id) ?? 0} öğrenci{g.teacher ? ` · ${g.teacher}` : ""}</span></span>
                  {taken.has(g.id)
                    ? <span className="tag g">Yoklama alındı</span>
                    : <Link className="btn" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={`/app/gruplar/${g.id}?d=${t}#yoklama`}>Yoklama al</Link>}
                </li>
              ))}
            </ul>
          ) : <p className="muted">Bugün ders yok.</p>}
        </div>
        {pending.length > 0 && (
          <div className="box">
            <h2>Ön kayıt talepleri</h2>
            <ul className="list">
              {pending.map((e) => {
                const s = st.get(e.student_id);
                return (
                  <li key={e.id} style={{ flexWrap: "wrap" }}>
                    <span><Link href={`/app/ogrenciler/${e.student_id}`}>{s?.name}</Link> <span className="muted">· {gr.get(e.group_id)?.name} · veli {s?.parent_name}</span></span>
                    <span className="btns" style={{ alignItems: "center" }}>
                      <WaButton phone={s?.parent_phone} text={msg.enrolled(center.name, s?.parent_name ?? null, s?.name ?? "", gr.get(e.group_id)?.name ?? "")} label="Veliye yaz" />
                      <EnrollButtons id={e.id} status={e.status} back="/app" />
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {absentToday.length > 0 && (
          <div className="box">
            <h2>Bugün gelmeyenler · veliye bildir</h2>
            <ul className="list">
              {absentToday.map((x) => {
                const s = st.get(x.student_id);
                return (
                  <li key={x.group_id + x.student_id}>
                    <span><Link href={`/app/ogrenciler/${x.student_id}`}>{s?.name}</Link> <span className="muted">· {gr.get(x.group_id)?.name}</span></span>
                    <WaButton phone={s?.parent_phone} text={msg.absent(center.name, s?.parent_name ?? null, s?.name ?? "", t)} label="Veliye bildir" />
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="box">
          <h2>Gecikmiş ödemeler</h2>
          {debts.length ? (
            <ul className="list">
              {debts.slice(0, 12).map(([id, d]) => {
                const s = st.get(id);
                return (
                  <li key={id}>
                    <span><Link href={`/app/ogrenciler/${id}`}>{s?.name ?? "Öğrenci"}</Link> <span className="tag r">{tl(d)}</span></span>
                    <WaButton phone={s?.parent_phone} text={msg.debt(center.name, s?.parent_name ?? null, s?.name ?? "", d)} label="Hatırlat" />
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">Gecikmiş ödeme yok.</p>}
        </div>
      </div>
    </>
  );
}
