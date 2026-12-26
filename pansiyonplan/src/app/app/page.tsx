import Link from "next/link";
import { RES, requireInn, siteUrl, type Reservation, type Room, type Totals } from "@/lib/inn";
import { addDays, fdate, net, nights, stamp, tl, today } from "@/lib/util";
import { setClean } from "./actions";
import Flash from "./Flash";
import { ResLine, StatusButtons, WaButton, arrivalText, depositText, expired, roomNames } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, inn } = await requireInn();
  const t = today(), tomorrow = addDays(t, 1), m0 = t.slice(0, 8) + "01", m1 = addDays(m0.slice(0, 8) + "28", 4).slice(0, 8) + "01";
  const [{ data: act }, { data: rms }, { data: month }, { data: pays }, { data: st }, { data: tot }, site] = await Promise.all([
    supabase.from("reservations").select(RES).in("status", ["talep", "onayli", "iceride"]).lte("check_in", addDays(t, 540)).order("check_in"),
    supabase.from("rooms").select("*").order("sort").order("name"),
    supabase.from("reservations").select("check_in,check_out,status,hold_until,reservation_rooms(room_id)").in("status", ["onayli", "iceride", "cikti"]).lt("check_in", m1).gt("check_out", m0),
    supabase.from("payments").select("amount,kind").gte("date", m0),
    supabase.from("customer_stats").select("customer_id,balance").gt("balance", 0),
    supabase.from("reservation_totals").select("*").in("status", ["onayli", "iceride"]),
    siteUrl(),
  ]);
  const rooms = new Map(((rms ?? []) as Room[]).map((x) => [x.id, x])), active = [...rooms.values()].filter((x) => x.active);
  const all = (act ?? []) as Reservation[], totals = new Map(((tot ?? []) as Totals[]).map((x) => [x.reservation_id, x]));
  const inside = all.filter((r) => r.status === "iceride"), coming = all.filter((r) => r.status === "onayli");
  const arrivals = coming.filter((r) => r.check_in <= t), leaving = inside.filter((r) => r.check_out <= t), next = coming.filter((r) => r.check_in === tomorrow);
  const pending = all.filter((r) => r.status === "talep").sort((a, b) => Number(expired(a)) - Number(expired(b)));
  const dirty = active.filter((r) => !r.clean);
  const noKbs = inside.map((r) => ({ r, k: totals.get(r.id) })).filter(({ r, k }) => (k?.reported ?? 0) < Math.max(r.adults + r.children, k?.guests ?? 0));
  const sold = (month ?? []).reduce((a, r) => a + Math.max(0, nights(r.check_in > m0 ? r.check_in : m0, r.check_out < m1 ? r.check_out : m1)) * r.reservation_rooms.length, 0);
  const cap = active.length * nights(m0, m1);
  const tonight = [...inside, ...coming].filter((r) => r.check_in <= t && r.check_out > t).reduce((a, r) => a + r.reservation_rooms.length, 0);
  return (
    <>
      <Flash m={m} />
      <div className="row"><h1>{fdate(t, true)}</h1><div className="btns"><Link className="btn" href="/app/yeni">+ Rezervasyon</Link></div></div>
      <div className="kpis">
        <div className="kpi"><span>Bu gece dolu oda</span><b>{tonight} / {active.length}</b><span>{inside.reduce((a, r) => a + r.adults + r.children, 0)} kişi içeride</span></div>
        <div className="kpi"><span>Bu ay doluluk</span><b>%{cap ? Math.round((sold / cap) * 100) : 0}</b><span>{sold} oda gecesi satıldı</span></div>
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(net(pays ?? []))}</b></div>
        <div className="kpi"><span>Alacak</span><b>{tl((st ?? []).reduce((a, d) => a + Number(d.balance), 0))}</b><span>{(st ?? []).length} misafir</span></div>
      </div>
      {!active.length && <div className="note">Önce <Link href="/app/odalar">Odalar</Link> sayfasından odalarını ve gecelik fiyatlarını ekle.</div>}
      {active.length > 0 && active.every((r) => !Number(r.price)) && <div className="note warn">Odaların gecelik fiyatı 0 ₺. <Link href="/app/odalar">Fiyatlarını gir</Link>; fiyatı olmayan oda internetten satılmaz.</div>}
      {noKbs.length > 0 && (
        <div className="box alert">
          <h2>KBS&apos;ye bildirilmeyi bekleyenler</h2>
          <ul className="list">{noKbs.map(({ r, k }) => { const need = Math.max(r.adults + r.children, k?.guests ?? 0); return <li key={r.id}><span><Link href={`/app/rezervasyon/${r.id}`}><b>{r.customers?.name}</b></Link> <span className="muted">{roomNames(r, rooms)} · {(k?.guests ?? 0) < need ? `${need - (k?.guests ?? 0)} kişinin kimlik bilgisi eksik` : `${need - (k?.reported ?? 0)} kişi bildirilmedi`}</span></span><Link className="btn small" href="/app/kbs">KBS listesi</Link></li>; })}</ul>
        </div>
      )}
      <div className="grid2">
        <div className="box">
          <h2>Bugün girişler <span className="muted">{arrivals.length}</span></h2>
          {arrivals.length ? <ul className="list">{arrivals.map((r) => { const dirtyRoom = r.reservation_rooms.some((x) => rooms.get(x.room_id)?.clean === false); return <ResLine key={r.id} r={r} rooms={rooms} back="/app">{r.check_in < t && <span className="tag r">{fdate(r.check_in)} girişliydi</span>}{dirtyRoom && <span className="tag w">oda hazır değil</span>}</ResLine>; })}</ul> : <p className="muted">Bugün giriş yok.</p>}
        </div>
        <div className="box">
          <h2>Bugün çıkışlar <span className="muted">{leaving.length}</span></h2>
          {leaving.length ? <ul className="list">{leaving.map((r) => { const k = totals.get(r.id), left = Number(k?.total ?? 0) - Number(k?.paid ?? 0); return <ResLine key={r.id} r={r} rooms={rooms} back="/app" buttons={false}>{r.check_out < t && <span className="tag r">{fdate(r.check_out)} çıkmalıydı</span>}{left > 0 && <span className="tag r">{tl(left)} kaldı</span>}<Link className="btn small" href={`/app/rezervasyon/${r.id}#cikis`}>Çıkış yap</Link></ResLine>; })}</ul> : <p className="muted">Bugün çıkış yok.</p>}
        </div>
        {pending.length > 0 && (
          <div className="box">
            <h2>Kapora ve onay bekleyenler <span className="muted">{pending.length}</span></h2>
            <ul className="list">
              {pending.map((r) => (
                <ResLine key={r.id} r={r} rooms={rooms} back="/app" buttons={false}>
                  {r.hold_until && !expired(r) && <span className="muted">oda {stamp(r.hold_until)}&apos;e kadar tutuluyor</span>}
                  {Number(r.deposit) > 0 && <WaButton phone={r.customers?.phone} text={depositText(inn.name, r, inn.deposit_note, site)} label="Kapora iste" />}
                  <StatusButtons r={r} back="/app" />
                </ResLine>
              ))}
            </ul>
          </div>
        )}
        <div className="box">
          <h2>Yarın gelecekler <span className="muted">{next.length}</span></h2>
          {next.length ? <ul className="list">{next.map((r) => { const k = totals.get(r.id); return <ResLine key={r.id} r={r} rooms={rooms} back="/app" buttons={false}><span className={`tag ${(k?.guests ?? 0) >= r.adults + r.children ? "g" : ""}`}>kimlik {k?.guests ?? 0}/{r.adults + r.children}</span><WaButton phone={r.customers?.phone} text={arrivalText(inn.name, r, inn.check_in_time, site)} label="Varış mesajı" /></ResLine>; })}</ul> : <p className="muted">Yarın giriş yok.</p>}
          <p className="muted">Mesajdaki bağlantıdan misafir konaklayanların kimlik bilgisini gelmeden yazar, kapıda beklemez.</p>
        </div>
        <div className="box">
          <h2>Hazırlanacak odalar <span className="muted">{dirty.length}</span></h2>
          {dirty.length ? <ul className="list">{dirty.map((r) => <li key={r.id}><span><b>{r.name}</b> {arrivals.some((x) => x.reservation_rooms.some((q) => q.room_id === r.id)) && <span className="tag w">bugün giriş var</span>}</span><form action={setClean}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="clean" value="1" /><input type="hidden" name="back" value="/app" /><button className="small">Hazır</button></form></li>)}</ul> : <p className="muted">Bütün odalar hazır.</p>}
        </div>
        <div className="box">
          <h2>İçeridekiler <span className="muted">{inside.length}</span></h2>
          {inside.length ? <ul className="list">{inside.map((r) => <li key={r.id}><span><Link href={`/app/rezervasyon/${r.id}`}><b>{r.customers?.name}</b></Link> <span className="muted">{roomNames(r, rooms)} · çıkış {fdate(r.check_out)}</span></span></li>)}</ul> : <p className="muted">Şu an konaklayan yok.</p>}
        </div>
      </div>
    </>
  );
}
