import Link from "next/link";
import { requireCenter, type Group } from "@/lib/center";
import { DAYS, hhmm, today, weekday } from "@/lib/util";

export default async function Program() {
  const { supabase } = await requireCenter();
  const [{ data: groups }, { data: enr }] = await Promise.all([
    supabase.from("groups").select("*").eq("active", true).order("start_time"),
    supabase.from("enrollments").select("group_id").eq("status", "aktif"),
  ]);
  const counts = new Map<string, number>();
  (enr ?? []).forEach((e) => counts.set(e.group_id, (counts.get(e.group_id) || 0) + 1));
  const list = (groups ?? []) as Group[];
  const wd = weekday(today());
  return (
    <>
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Haftalık ders programı</h1>
        <Link className="btn ghost" href="/app/gruplar">+ Grup ekle</Link>
      </div>
      {!list.length && <p className="muted">Henüz grup yok. <Link href="/app/gruplar">İlk grubunu oluştur.</Link></p>}
      <div className="week">
        {DAYS.map((dn, i) => {
          const items = list.filter((g) => g.days.includes(i));
          return (
            <div key={dn} className={"day" + (i === wd ? " today" : "")}>
              <h3>{dn}</h3>
              {items.map((g) => {
                const c = counts.get(g.id) ?? 0;
                return (
                  <Link key={g.id} href={`/app/gruplar/${g.id}`} className="cls">
                    <b>{hhmm(g.start_time)}–{hhmm(g.end_time)}</b>
                    <span>{g.name}{g.teacher ? ` · ${g.teacher}` : ""}</span>
                    <div className="meter"><i style={{ width: `${Math.min(100, (c / g.capacity) * 100)}%` }} /></div>
                    <span>{c}/{g.capacity} öğrenci</span>
                  </Link>
                );
              })}
              {!items.length && <p className="muted" style={{ fontSize: 13 }}>Ders yok</p>}
            </div>
          );
        })}
      </div>
    </>
  );
}
