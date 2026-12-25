import Link from "next/link";
import { RES, requireRestaurant, type Reservation, type Stats, type Table } from "@/lib/rest";
import { LIVE, SHORT_DAYS, addDays, clock, fdate, isDate, isTime, localTime, serviceMinute, serviceToday, weekday } from "@/lib/util";
import { addReservation } from "../actions";
import Flash from "../Flash";
import { ResLine, guest } from "../parts";
import ReservationForm from "../ReservationForm";

export default async function MasaPlani({ searchParams }: { searchParams: Promise<{ m?: string; d?: string; t?: string; masa?: string; c?: string; yeni?: string }> }) {
  const sp = await searchParams;
  const { supabase, rest } = await requireRestaurant();
  const t = serviceToday(rest.open_to), d = isDate(sp.d) ? sp.d : t;
  const [{ data: rs }, { data: tbs }, { data: cs }, { data: st }, { data: closed }] = await Promise.all([
    supabase.from("reservations").select(RES).eq("day", d).order("starts_at"),
    supabase.from("tables").select("*").order("sort").order("name"),
    supabase.from("customers").select("id,name,phone").order("name"),
    supabase.from("customer_stats").select("customer_id,visits,noshows_year"),
    supabase.from("closures").select("reason").eq("day", d).maybeSingle(),
  ]);
  const all = (rs ?? []) as Reservation[], tmap = new Map(((tbs ?? []) as Table[]).map((x) => [x.id, x]));
  const shown = all.filter((r) => LIVE.includes(r.status) || r.status === "tamam"), live = all.filter((r) => LIVE.includes(r.status));
  const tables = [...tmap.values()].filter((x) => x.active || shown.some((r) => r.reservation_tables.some((q) => q.table_id === x.id)));
  const from = rest.open_from * 60, to = rest.open_to * 60, span = to - from;
  const hours = [...Array(rest.open_to - rest.open_from)].map((_, i) => rest.open_from + i);
  const pos = (r: Reservation) => {
    const a = Math.max(from, serviceMinute(d, r.starts_at)), b = Math.min(to, serviceMinute(d, r.ends_at));
    return { left: `${((a - from) / span) * 100}%`, width: `calc(${(Math.max(b - a, 15) / span) * 100}% - 3px)` };
  };
  const at = (h: number) => shown.filter((r) => serviceMinute(d, r.starts_at) < (h + 1) * 60 && serviceMinute(d, r.ends_at) > h * 60).reduce((a, r) => a + r.party, 0);
  const nowMin = serviceMinute(t, new Date().toISOString());
  const homeless = live.filter((r) => !r.reservation_tables.length);
  const gone = all.filter((r) => r.status === "gelmedi" || r.status === "iptal");
  const areas = [...new Set(tables.map((x) => x.area))];
  const stats = new Map(((st ?? []) as Stats[]).map((x) => [x.customer_id, x]));
  const shut = !rest.open_days.includes(weekday(d));
  const open = !!(sp.yeni || sp.masa || sp.c);
  const here = `/app/masa-plani?d=${d}`;
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{fdate(d, true)}{(shut || closed) && <span className="muted" style={{ fontSize: 16 }}> · {closed ? closed.reason || "online rezervasyona kapalı" : "kapalı gün"}</span>}</h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/masa-plani?d=${addDays(d, -1)}`} aria-label="Önceki gün">←</Link>
          <Link className="btn ghost" href="/app/masa-plani">Bugün</Link>
          <Link className="btn ghost" href={`/app/masa-plani?d=${addDays(d, 1)}`} aria-label="Sonraki gün">→</Link>
          <form><input type="date" name="d" defaultValue={d} key={d} aria-label="Tarihe git" style={{ width: 150 }} /> <button className="ghost">Git</button></form>
        </div>
      </div>
      <div className="chips">
        {[...Array(7)].map((_, i) => { const x = addDays(t, i); return <Link key={x} className={x === d ? "on" : ""} href={`/app/masa-plani?d=${x}`}>{SHORT_DAYS[weekday(x)]} {fdate(x)}</Link>; })}
      </div>
      {!tables.length ? <div className="note">Masa planını kullanmak için önce <Link href="/app/masalar">masalarını ekle</Link>.</div> : (
        <>
          <details className="add" open={open} key={here + open}>
            <summary className="btn">+ Yeni rezervasyon</summary>
            <div className="box">
              <ReservationForm key={`${d}${sp.masa}${sp.t}${sp.c}${sp.m}`} action={addReservation} day={d} lateUntil={Math.max(rest.open_to - 24, 0) * 60} stay={rest.stay_minutes}
                back={sp.c ? `${here}&c=${sp.c}` : undefined}
                tables={tables.filter((x) => x.active).map(({ id, name, area, seats }) => ({ id, name, area, seats }))}
                busy={live.flatMap((r) => r.reservation_tables.map((x) => ({ t: x.table_id, a: serviceMinute(d, r.starts_at), b: serviceMinute(d, r.ends_at) })))}
                guests={(cs ?? []).map((c) => ({ id: c.id, label: c.phone ? `${c.name} · ${c.phone}` : c.name, noshows: stats.get(c.id)?.noshows_year ?? 0, visits: stats.get(c.id)?.visits ?? 0 }))}
                noshowLimit={rest.noshow_limit}
                initial={{ time: isTime(sp.t) ? sp.t : rest.open_to > 20 && rest.open_from <= 20 ? "20:00" : clock(from + 60), tables: sp.masa ? [sp.masa] : undefined, customerId: sp.c, party: Math.min(2, tmap.get(sp.masa ?? "")?.seats ?? 2) }} />
            </div>
          </details>
          <p className="muted" style={{ marginTop: -4 }}>{shown.length} rezervasyon · {shown.reduce((a, r) => a + r.party, 0)} kişi. Boş saate dokununca o masa ve saatle yeni rezervasyon açılır.</p>
          {homeless.length > 0 && <div className="box"><h2>Masası seçilmemiş</h2><ul className="list">{homeless.map((r) => <ResLine key={r.id} r={r} tables={tmap} back={here} buttons={false}><Link className="btn ghost" href={`/app/rezervasyon/${r.id}`}>Masa seç</Link></ResLine>)}</ul></div>}
          <div className="plan">
            <div className="in">
              <div className="ln"><div className="nm">Masa<small>saatte kişi</small></div><div className="hd">{hours.map((h) => <div key={h}>{clock(h * 60)}<small>{at(h) || ""}</small></div>)}</div></div>
              {areas.map((a) => (
                <div key={a}>
                  <div className="area"><span>{a}</span></div>
                  {tables.filter((x) => x.area === a).map((x) => (
                    <div className="ln" key={x.id}>
                      <div className="nm">{x.name}<small>{x.seats} kişilik</small></div>
                      <div className="tr">
                        {hours.map((h) => <Link key={h} className="cell" href={`${here}&masa=${x.id}&t=${clock(h * 60)}`} aria-label={`${x.name}, ${clock(h * 60)} için rezervasyon`} />)}
                        {shown.filter((r) => r.reservation_tables.some((q) => q.table_id === x.id)).map((r) => (
                          <Link key={r.id} className={`bar-r ${r.status}`} style={pos(r)} href={`/app/rezervasyon/${r.id}`} title={`${localTime(r.starts_at)}–${localTime(r.ends_at)} ${guest(r)}, ${r.party} kişi`}>
                            <b>{guest(r)}</b>{localTime(r.starts_at)} · {r.party} kişi{r.confirmed_at && " ✓"}
                          </Link>
                        ))}
                        {d === t && nowMin > from && nowMin < to && <span className="now" style={{ left: `${((nowMin - from) / span) * 100}%` }} />}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <p className="muted"><span className="tag" style={{ background: "var(--plum)", color: "#fff" }}>bekleniyor</span> <span className="tag w">onay bekliyor</span> <span className="tag" style={{ background: "var(--acc)", color: "var(--onacc)" }}>masada</span> <span className="tag">kalktı</span> · ✓ misafir geleceğini bildirdi</p>
          {gone.length > 0 && <div className="box"><h2>Gelmeyen ve iptal</h2><ul className="list">{gone.map((r) => <ResLine key={r.id} r={r} tables={tmap} back={here} />)}</ul></div>}
        </>
      )}
    </>
  );
}
