import Link from "next/link";
import { RES, requireRestaurant, type Reservation, type Table } from "@/lib/rest";
import { addDays, dur, localTime, serviceMinute, serviceToday } from "@/lib/util";
import { addReservation, closeTable, setStatus } from "../actions";
import Flash from "../Flash";
import { guest } from "../parts";
import ReservationForm from "../ReservationForm";
import Refresh from "./Refresh";

export default async function Salon({ searchParams }: { searchParams: Promise<{ m?: string; otur?: string }> }) {
  const sp = await searchParams;
  const { supabase, rest } = await requireRestaurant();
  const t = serviceToday(rest.open_to), now = Date.now();
  const [{ data: rs }, { data: tbs }] = await Promise.all([
    supabase.from("reservations").select(RES).or(`day.eq.${t},and(status.eq.oturdu,day.gte.${addDays(t, -2)})`).in("status", ["talep", "planli", "oturdu"]).order("starts_at"),
    supabase.from("tables").select("*").eq("active", true).order("sort").order("name"),
  ]);
  const list = (rs ?? []) as Reservation[], tables = (tbs ?? []) as Table[];
  const at = (id: string) => list.filter((r) => r.reservation_tables.some((x) => x.table_id === id));
  const areas = [...new Set(tables.map((x) => x.area))];
  const sit = tables.find((x) => x.id === sp.otur);
  const seated = list.filter((r) => r.status === "oturdu");
  const nowMin = serviceMinute(t, new Date().toISOString());
  const nextOf = sit ? at(sit.id).find((r) => r.status !== "oturdu" && new Date(r.starts_at).getTime() > now) : undefined;
  const room = nextOf ? Math.floor((new Date(nextOf.starts_at).getTime() - now) / 60000) : 9999;
  return (
    <>
      <Flash m={sp.m} />
      <Refresh />
      <div className="row">
        <h1 style={{ fontSize: 28 }}>Salon <span className="muted" style={{ fontSize: 16 }}>{localTime(new Date().toISOString())} · {seated.length} masa grubu, {seated.reduce((a, r) => a + r.party, 0)} kişi oturuyor</span></h1>
        <Link className="btn ghost" href="/app/masa-plani">Masa planı</Link>
      </div>
      {!tables.length && <div className="note">Önce <Link href="/app/masalar">masalarını ekle</Link>.</div>}
      {sit && (
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}><h2 style={{ margin: 0 }}>Kapıdan gelen: {sit.name}</h2><Link href="/app/salon">Vazgeç</Link></div>
          {nextOf && <p className="note">Bu masa saat {localTime(nextOf.starts_at)} için ayrıldı ({guest(nextOf)}, {nextOf.party} kişi). Oturma süresini ona göre ayarladık.</p>}
          <ReservationForm key={sit.id} action={addReservation} back={`/app/salon?otur=${sit.id}`} tables={tables} day={t} lateUntil={0} stay={Math.max(15, Math.min(rest.stay_minutes, room))}
            busy={list.flatMap((r) => r.reservation_tables.map((x) => ({ t: x.table_id, a: serviceMinute(t, r.starts_at), b: serviceMinute(t, r.ends_at) })))}
            walkin={{ minute: nowMin, tableId: sit.id }} guests={[]} />
        </div>
      )}
      {areas.map((a) => (
        <section key={a}>
          <h2 style={{ fontSize: 20, margin: "8px 0 10px" }}>{a}</h2>
          <div className="floor">
            {tables.filter((x) => x.area === a).map((x) => {
              const rs = at(x.id), cur = rs.find((r) => r.status === "oturdu"), nx = rs.find((r) => r.status !== "oturdu" && new Date(r.ends_at).getTime() > now);
              const mins = nx ? Math.round((new Date(nx.starts_at).getTime() - now) / 60000) : null;
              const late = cur ? Math.round((now - new Date(cur.ends_at).getTime()) / 60000) : 0;
              return (
                <div key={x.id} className={`tb ${cur ? "dolu" : mins !== null && mins <= 60 ? "yakin" : ""} ${late > 0 ? "asti" : ""}`}>
                  <h3>{x.name}<small>{x.seats} kişilik</small></h3>
                  {cur ? (
                    <>
                      <span><Link href={`/app/rezervasyon/${cur.id}`}>{guest(cur)}</Link> · {cur.party} kişi</span>
                      <span className="muted">{dur(Math.max(0, (now - new Date(cur.seated_at ?? cur.starts_at).getTime()) / 60000))} oldu{late > 0 ? <b> · süresi {dur(late)} aştı</b> : `, ${localTime(cur.ends_at)} gibi boşalır`}</span>
                    </>
                  ) : <span className="muted">{mins !== null && mins <= 0 ? "Misafir bekleniyor" : "Boş"}</span>}
                  {nx && <span>{cur ? "Sıradaki" : "Rezerve"} {localTime(nx.starts_at)} · <Link href={`/app/rezervasyon/${nx.id}`}>{guest(nx)}</Link> · {nx.party} kişi</span>}
                  <div className="btns">
                    {cur ? (
                      <><form action={closeTable}><input type="hidden" name="id" value={cur.id} /><input type="hidden" name="back" value="/app/salon" /><button className="ghost" style={{ color: "var(--ink)" }}>Kalktı</button></form>
                        <Link className="btn link" href={`/app/rezervasyon/${cur.id}`}>Hesap yaz</Link></>
                    ) : (
                      <>
                        {nx && nx.status === "planli" && mins! <= 60 && <form action={setStatus}><input type="hidden" name="id" value={nx.id} /><input type="hidden" name="status" value="oturdu" /><input type="hidden" name="back" value="/app/salon" /><button>Oturdu</button></form>}
                        {(mins === null || mins > 15) && <Link className="btn ghost" href={`/app/salon?otur=${x.id}`}>Kapıdan oturt</Link>}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
