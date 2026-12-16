import Link from "next/link";
import { requireStudio } from "@/lib/studio";
import { DAYS, addDays, fdate, hhmm, isDate, monday, today } from "@/lib/util";
import { addClass } from "../actions";
import Flash from "../Flash";

export default async function Program({ searchParams }: { searchParams: Promise<{ w?: string; m?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireStudio();
  const t = today();
  const ws = monday(isDate(sp.w) ? sp.w : t);
  const [{ data: classes }, { data: bs }] = await Promise.all([
    supabase.from("classes").select("*").eq("active", true).order("start_time"),
    supabase.from("bookings").select("class_id,date,status").neq("status", "cancel").gte("date", ws).lte("date", addDays(ws, 6)),
  ]);
  const cls = classes ?? [];
  const b = bs ?? [];
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <Link className="btn ghost" href={`/app/program?w=${addDays(ws, -7)}`} aria-label="Önceki hafta">‹</Link>
          <b>{fdate(ws)} – {fdate(addDays(ws, 6))}</b>
          <Link className="btn ghost" href={`/app/program?w=${addDays(ws, 7)}`} aria-label="Sonraki hafta">›</Link>
          <Link href="/app/program">Bu hafta</Link>
        </div>
      </div>
      <details className="add">
        <summary className="btn">+ Ders ekle</summary>
        <div className="box">
          <form action={addClass} className="grid">
            <input type="hidden" name="back" value={`/app/program?w=${ws}`} />
            <label>Ders adı<input name="title" required placeholder="Reformer başlangıç" /></label>
            <label>Eğitmen<input name="coach" /></label>
            <label>Gün<select name="day">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
            <label>Saat<input name="time" type="time" required defaultValue="09:00" /></label>
            <label>Kontenjan<input name="cap" type="number" min={1} required defaultValue={6} /></label>
            <button>Programa ekle</button>
          </form>
        </div>
      </details>
      <div className="week">
        {DAYS.map((d, i) => {
          const date = addDays(ws, i);
          const list = cls.filter((c) => c.day === i);
          return (
            <div key={d} className={"day" + (date === t ? " today" : "")}>
              <h3>{d} <small>{fdate(date)}</small></h3>
              {list.length ? list.map((c) => {
                const here = b.filter((x) => x.class_id === c.id && x.date === date);
                const ok = here.filter((x) => x.status === "ok").length;
                const wait = here.length - ok;
                return (
                  <Link key={c.id} className="cls" href={`/app/program/ders?c=${c.id}&d=${date}`}>
                    <b>{hhmm(c.start_time)} {c.title}</b>
                    <span>{c.coach ? c.coach + " · " : ""}{ok}/{c.cap}{wait ? ` · ${wait} bekliyor` : ""}</span>
                    <div className="meter"><i style={{ width: `${Math.min(100, (ok / c.cap) * 100)}%` }} /></div>
                  </Link>
                );
              }) : <p className="muted">—</p>}
            </div>
          );
        })}
      </div>
    </>
  );
}
