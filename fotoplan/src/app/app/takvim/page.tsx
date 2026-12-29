import Link from "next/link";
import { SHOOT, requireStudio, type Leave, type Resource, type Shoot } from "@/lib/studio";
import { MONTHS, SHORT_DAYS, addDays, at, fdate, hour, today, weekday } from "@/lib/util";
import Flash from "../Flash";
import { customerName, day } from "../parts";

export default async function Takvim({ searchParams }: { searchParams: Promise<{ ay?: string; kisi?: string; m?: string }> }) {
  const sp = await searchParams, t = today();
  const ay = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.ay ?? "") ? sp.ay! : t.slice(0, 7), first = ay + "-01", next = addDays(first, 32).slice(0, 7), prev = addDays(first, -1).slice(0, 7), last = addDays(next + "-01", -1);
  const from = addDays(first, -weekday(first)), days: string[] = [];
  for (let d = from; d <= last || weekday(d) !== 0; d = addDays(d, 1)) days.push(d);
  const end = days[days.length - 1];
  const { supabase } = await requireStudio();
  const [{ data: ss }, { data: rs }, { data: ls }] = await Promise.all([
    supabase.from("shoots").select(SHOOT).neq("status", "iptal").gte("starts_at", at(from, "00:00")).lt("starts_at", at(addDays(end, 1), "00:00")).order("starts_at"),
    supabase.from("resources").select("*").order("kind").order("sort").order("name"),
    supabase.from("leaves").select("*").lte("starts", end).gte("ends", from),
  ]);
  const all = (rs ?? []) as Resource[], leaves = (ls ?? []) as Leave[], who = all.find((r) => r.id === sp.kisi);
  const list = ((ss ?? []) as Shoot[]).filter((x) => !who || x.shoot_crew.some((c) => c.resource_id === who.id)), inMonth = list.filter((x) => day(x).startsWith(ay));
  const q = (a: string, k = who?.id) => `/app/takvim?ay=${a}${k ? `&kisi=${k}` : ""}`, [y, mo] = ay.split("-").map(Number);
  const names = (x: Shoot) => x.shoot_crew.map((c) => all.find((r) => r.id === c.resource_id)?.name.split(" ")[0]).filter(Boolean).join(", ") || "ekip yok";
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1>{MONTHS[mo - 1]} {y} <span className="muted">{inMonth.length} çekim</span></h1>
        <div className="btns">
          <Link className="btn ghost" href={q(prev)} aria-label="Önceki ay">←</Link><Link className="btn ghost" href={q(t.slice(0, 7))}>Bu ay</Link><Link className="btn ghost" href={q(next)} aria-label="Sonraki ay">→</Link>
          <Link className="btn" href={`/app/yeni?gun=${ay === t.slice(0, 7) ? t : first}`}>+ Çekim ekle</Link>
        </div>
      </div>
      <div className="chips"><Link className={who ? "" : "on"} href={q(ay, "")}>Herkes</Link>{all.filter((r) => r.active).map((r) => <Link key={r.id} className={who?.id === r.id ? "on" : ""} href={q(ay, r.id)}>{r.name}</Link>)}</div>
      <div className="month">
        {SHORT_DAYS.map((d) => <div key={d} className="hd">{d}</div>)}
        {days.map((d) => {
          const mine = list.filter((x) => day(x) === d), off = leaves.filter((l) => l.starts <= d && l.ends >= d && (!who || !l.resource_id || l.resource_id === who.id));
          return (
            <div key={d} className={`cell ${d.startsWith(ay) ? "" : "out"} ${off.some((l) => !l.resource_id) ? "off" : ""} ${d === t ? "today" : ""} ${mine.length || off.length || d === t ? "" : "empty"}`}>
              <div className="no"><b>{Number(d.slice(8))}</b><span className="wd">{fdate(d, true)}</span>{d >= t && <Link href={`/app/yeni?gun=${d}${who?.kind === "kisi" ? `&ekip=${who.id}` : ""}`} aria-label={`${fdate(d, true)}: çekim ekle`}>+</Link>}</div>
              {off.map((l) => <small key={l.id} className="lv">{l.resource_id ? `${all.find((r) => r.id === l.resource_id)?.name} izinli` : l.note || "Kapalı"}</small>)}
              {mine.map((x) => <Link key={x.id} href={`/app/cekim/${x.id}`} className={`jobc ${x.status}`} title={`${customerName(x)} · ${x.title} · ${names(x)}`}><b>{hour(x.starts_at)} {customerName(x)}</b><span>{x.title}</span><span>{names(x)}</span></Link>)}
            </div>
          );
        })}
      </div>
      <div className="legend"><span className="talep">Kapora bekliyor</span><span className="planli">Kesinleşti</span><span className="cekildi">Çekildi</span></div>
      <p className="muted">Aynı kişi ve aynı salon iki çekime yazılamaz; araya <Link href="/app/ayarlar">Ayarlar</Link>&apos;daki yol ve hazırlık payı konur.</p>
    </>
  );
}
