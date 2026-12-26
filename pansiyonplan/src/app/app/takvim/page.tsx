import Link from "next/link";
import { RES, requireInn, type Reservation, type Room } from "@/lib/inn";
import { LIVE, MONTHS, SHORT_DAYS, addDays, fdate, isDate, nights, people, stay, today, weekday } from "@/lib/util";
import Flash from "../Flash";
import { expired, guestName } from "../parts";

const SPAN = 21;

/** Oda takvimi: her oda bir satır, günler yan yana. Çubuk giriş günü ortasından çıkış günü ortasına uzanır. */
export default async function Takvim({ searchParams }: { searchParams: Promise<{ m?: string; d?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireInn();
  const t = today(), from = isDate(sp.d) ? sp.d : addDays(t, -2), to = addDays(from, SPAN);
  const [{ data: rs }, { data: rms }, { data: ss }] = await Promise.all([
    supabase.from("reservations").select(RES).lt("check_in", to).gt("check_out", from).in("status", [...LIVE, "cikti"]).order("check_in"),
    supabase.from("rooms").select("*").order("sort").order("name"),
    supabase.from("seasons").select("*").lt("starts", to).gte("ends", from).order("starts"),
  ]);
  const all = ((rs ?? []) as Reservation[]).filter((r) => !expired(r));
  const rooms = ((rms ?? []) as Room[]).filter((r) => r.active || all.some((x) => x.reservation_rooms.some((q) => q.room_id === r.id)));
  const days = [...Array(SPAN)].map((_, i) => addDays(from, i)), kinds = [...new Set(rooms.map((r) => r.kind))], sellable = rooms.filter((r) => r.active).length;
  const full = (d: string) => all.filter((r) => r.check_in <= d && r.check_out > d).reduce((a, r) => a + r.reservation_rooms.length, 0);
  const pos = (r: Reservation) => {
    const a = Math.max(0, nights(from, r.check_in) + 0.5), b = Math.min(SPAN, nights(from, r.check_out) + 0.5);
    return { left: `calc(${(a / SPAN) * 100}% + 1px)`, width: `calc(${((b - a) / SPAN) * 100}% - 2px)` };
  };
  const season = (d: string) => (ss ?? []).find((s) => s.starts <= d && s.ends >= d);
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1>{MONTHS[Number(from.slice(5, 7)) - 1]}{from.slice(5, 7) !== addDays(to, -1).slice(5, 7) && ` – ${MONTHS[Number(addDays(to, -1).slice(5, 7)) - 1]}`} {addDays(to, -1).slice(0, 4)}</h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(from, -14)}`} aria-label="İki hafta geri">←</Link>
          <Link className="btn ghost" href="/app/takvim">Bugün</Link>
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(from, 14)}`} aria-label="İki hafta ileri">→</Link>
          <form className="btns"><input type="date" name="d" defaultValue={from} key={from} aria-label="Tarihe git" style={{ width: 150 }} /><button className="ghost">Git</button></form>
          <Link className="btn" href="/app/yeni">+ Rezervasyon</Link>
        </div>
      </div>
      {!rooms.length ? <div className="note">Takvimi kullanmak için önce <Link href="/app/odalar">odalarını ekle</Link>.</div> : (
        <>
          <p className="muted" style={{ marginTop: -4 }}>Boş güne dokununca o oda ve giriş tarihiyle yeni rezervasyon açılır.{(ss ?? []).length > 0 && <> Renkli başlıklar: {(ss ?? []).map((s) => `${s.name} (${fdate(s.starts)} – ${fdate(s.ends)})`).join(", ")}.</>}</p>
          <div className="plan">
            <div className="in">
              <div className="ln">
                <div className="nm">Oda<small>dolu / {sellable}</small></div>
                <div className="hd">{days.map((d) => <div key={d} className={`${d === t ? "today" : ""} ${weekday(d) === 4 || weekday(d) === 5 ? "we" : ""} ${season(d) ? "sz" : ""}`} title={season(d)?.name}>{SHORT_DAYS[weekday(d)]}<b>{Number(d.slice(8))}</b><small>{full(d) || ""}</small></div>)}</div>
              </div>
              {kinds.map((k) => (
                <div key={k}>
                  <div className="area"><span>{k}</span></div>
                  {rooms.filter((r) => r.kind === k).map((x) => (
                    <div className="ln" key={x.id}>
                      <div className="nm">{x.name}<small>{x.capacity} kişilik{!x.clean && " · kirli"}</small></div>
                      <div className="tr">
                        {days.map((d) => <Link key={d} className={`cell ${d === t ? "today" : ""}`} href={`/app/yeni?in=${d}&oda=${x.id}&y=${Math.min(2, x.capacity)}`} aria-label={`${x.name}, ${fdate(d)} girişli rezervasyon`} />)}
                        {all.filter((r) => r.reservation_rooms.some((q) => q.room_id === x.id)).map((r) => (
                          <Link key={r.id} className={`bar-r ${r.status}`} style={pos(r)} href={`/app/rezervasyon/${r.id}`} title={`${guestName(r)}, ${stay(r.check_in, r.check_out)}${r.status !== "kapali" ? `, ${people(r)}` : ""}`}>
                            <b>{guestName(r)}</b><span>{r.status === "kapali" ? "kapalı" : `${nights(r.check_in, r.check_out)} gece · ${r.adults + r.children} kişi`}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <p className="legend"><span className="onayli">gelecek</span><span className="talep">kapora bekliyor</span><span className="iceride">içeride</span><span className="cikti">çıktı</span><span className="kapali">kapalı</span></p>
        </>
      )}
    </>
  );
}
