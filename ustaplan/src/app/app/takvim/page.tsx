import Link from "next/link";
import { Fragment } from "react";
import { JOB, requireFirm, type Job, type Leave, type Team } from "@/lib/firm";
import { SHORT_DAYS, addDays, at, fdate, hour, isDate, localDate, span, tl, today, weekday } from "@/lib/util";
import Flash from "../Flash";
import { customerName, total } from "../parts";

const dayNo = (j: Job, day: string) => Math.round((Date.parse(day) - Date.parse(localDate(j.starts_at))) / 864e5) + 1;

export default async function Takvim({ searchParams }: { searchParams: Promise<{ d?: string; m?: string }> }) {
  const sp = await searchParams;
  const t = today(), d = isDate(sp.d) ? sp.d : t, mon = addDays(d, -weekday(d)), days = [...Array(7)].map((_, i) => addDays(mon, i));
  const { supabase, firm } = await requireFirm();
  const [{ data: js }, { data: ts }, { data: ls }] = await Promise.all([
    supabase.from("jobs").select(JOB).neq("status", "iptal").gte("last_day", mon).lt("starts_at", at(addDays(mon, 7), "00:00")).order("starts_at"),
    supabase.from("teams").select("*").order("sort").order("name"),
    supabase.from("leaves").select("*").lte("starts", days[6]).gte("ends", mon),
  ]);
  const jobs = (js ?? []) as Job[], leaves = (ls ?? []) as Leave[], teams = ((ts ?? []) as Team[]).filter((x) => x.active || jobs.some((j) => j.team_id === x.id));
  const rows: (Team | null)[] = [...(jobs.some((j) => !j.team_id) ? [null] : []), ...teams];
  const cell = (tm: Team | null, day: string) => {
    const off = leaves.find((l) => l.starts <= day && l.ends >= day && (l.team_id === null || l.team_id === tm?.id));
    const list = jobs.filter((j) => j.team_id === (tm?.id ?? null) && localDate(j.starts_at) <= day && j.last_day >= day);
    return (
      <div key={day} className={`cell ${off ? "off" : ""} ${!tm ? "none" : ""}`}>
        {off && tm && <span>{off.note || (off.team_id ? "İzinli" : "Tatil")}</span>}
        {list.map((j) => (
          <Link key={j.id} href={`/app/is/${j.id}`} className={`jobc ${j.status}`} title={`${customerName(j)} · ${j.title}`}>
            <b>{j.days > 1 ? `${hour(j.starts_at)} · gün ${dayNo(j, day)}/${j.days}` : span(j.starts_at, j.minutes)}</b><span>{customerName(j)}</span><span>{j.title}</span>
          </Link>
        ))}
        {!off && tm?.active && day >= t && <Link className="plus" href={`/app/yeni?gun=${day}&ekip=${tm.id}`} aria-label={`${tm.name}, ${fdate(day, true)}: iş ekle`}>+</Link>}
      </div>
    );
  };
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1>{fdate(mon)} – {fdate(days[6])} <span className="muted">{jobs.length} iş, {tl(jobs.reduce((a, j) => a + total(j), 0))}</span></h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(mon, -7)}`} aria-label="Önceki hafta">←</Link>
          <Link className="btn ghost" href="/app/takvim">Bu hafta</Link>
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(mon, 7)}`} aria-label="Sonraki hafta">→</Link>
          <Link className="btn" href={`/app/yeni?gun=${d}`}>+ İş ekle</Link>
        </div>
      </div>
      <div className="week"><div className="in">
        <div className="nm" />
        {days.map((x, i) => <div key={x} className={`hd ${x === t ? "today" : ""}`}>{SHORT_DAYS[i]}<b>{Number(x.slice(8))}</b></div>)}
        {rows.map((tm) => <Fragment key={tm?.id ?? "yok"}><div className="nm">{tm?.name ?? "Ekip atanmadı"}<small>{tm ? tm.members : "Panel'den ata"}</small></div>{days.map((x) => cell(tm, x))}</Fragment>)}
      </div></div>
      <div className="legend"><span className="talep">Onay bekliyor</span><span className="planli">Planlı</span><span className="basladi">Ekip çalışıyor</span><span className="bitti">Bitti</span></div>
      <p className="muted">Aynı ekibe çakışan iş yazılamaz; iki iş arasına {firm.travel_min} dakika yol payı konur. Çok günlük iş, bitene kadar ekibin bütün günlerini kapatır. Payı <Link href="/app/ayarlar">Ayarlar</Link>&apos;dan değiştirebilirsin.</p>
    </>
  );
}
