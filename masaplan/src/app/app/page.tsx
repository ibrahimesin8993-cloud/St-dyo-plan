import Link from "next/link";
import { RES, requireRestaurant, siteUrl, type Reservation, type Stats, type Table } from "@/lib/rest";
import { addDays, fdate, localTime, net, serviceToday, tl, today } from "@/lib/util";
import Flash from "./Flash";
import { ResLine, WaButton, confirmText, depositText, lateText } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, rest } = await requireRestaurant();
  const t = serviceToday(rest.open_to), tomorrow = addDays(t, 1);
  const [{ data: near }, { data: pend }, { data: tbs }, { data: done }, { data: pays }, { data: st }, site] = await Promise.all([
    supabase.from("reservations").select(RES).in("day", [t, tomorrow]).neq("status", "talep").order("starts_at"),
    supabase.from("reservations").select(RES).eq("status", "talep").gt("ends_at", new Date().toISOString()).order("starts_at"),
    supabase.from("tables").select("*").order("sort").order("name"),
    supabase.from("reservations").select("status,party").in("status", ["oturdu", "tamam", "gelmedi"]).neq("source", "kapida").gte("day", addDays(t, -30)),
    supabase.from("payments").select("amount,kind").gte("date", today().slice(0, 8) + "01"),
    supabase.from("customer_stats").select("customer_id,noshows_year,balance").or("balance.gt.0,noshows_year.gt.0"),
    siteUrl(),
  ]);
  const tables = new Map(((tbs ?? []) as Table[]).map((x) => [x.id, x]));
  const active = [...tables.values()].filter((x) => x.active);
  const all = (near ?? []) as Reservation[], pending = (pend ?? []) as Reservation[];
  const today_ = all.filter((r) => r.day === t), now = Date.now();
  const waiting = today_.filter((r) => r.status === "planli");
  const late = waiting.filter((r) => new Date(r.starts_at).getTime() + rest.grace_minutes * 60000 < now);
  const next = waiting.filter((r) => !late.includes(r));
  const seated = today_.filter((r) => r.status === "oturdu");
  const over = today_.filter((r) => ["tamam", "gelmedi", "iptal"].includes(r.status));
  const tom = all.filter((r) => r.day === tomorrow && r.status === "planli");
  const live = [...waiting, ...seated, ...today_.filter((r) => r.status === "tamam")];
  const usedTables = new Set(seated.flatMap((r) => r.reservation_tables.map((x) => x.table_id))).size;
  const stats = new Map(((st ?? []) as Stats[]).map((x) => [x.customer_id, x]));
  const debts = [...stats.values()].filter((x) => Number(x.balance) > 0);
  const missed = (done ?? []).filter((x) => x.status === "gelmedi");
  const risk = (r: Reservation) => {
    const n = r.customer_id ? stats.get(r.customer_id)?.noshows_year ?? 0 : 0;
    return n > 0 ? <span className="tag r">{n} kez gelmedi</span> : null;
  };
  return (
    <>
      <Flash m={m} />
      <div className="kpis">
        <div className="kpi"><span>Bugün beklenen</span><b>{live.reduce((a, r) => a + r.party, 0)} kişi</b><span>{live.length} rezervasyon</span></div>
        <div className="kpi"><span>Şu an dolu masa</span><b>{usedTables} / {active.length}</b><Link href="/app/salon" style={{ fontSize: 13 }}>Salonu aç</Link></div>
        <div className="kpi"><span>Gelmeme oranı (30 gün)</span><b>%{done?.length ? Math.round((missed.length / done.length) * 100) : 0}</b><span>{missed.reduce((a, r) => a + r.party, 0)} kişi gelmedi</span></div>
        <div className="kpi"><span>Bu ay kaydedilen tahsilat</span><b>{tl(net(pays ?? []))}</b></div>
        <div className="kpi"><span>Cari alacak</span><b>{tl(debts.reduce((a, d) => a + Number(d.balance), 0))}</b><span>{debts.length} misafir</span></div>
      </div>
      {!active.length && <div className="note">Önce <Link href="/app/masalar">Masalar</Link> sayfasından masalarını ekle; rezervasyon almaya hemen başlayabilirsin.</div>}
      <div className="grid2">
        {late.length > 0 && (
          <div className="box" style={{ borderColor: "var(--bad)" }}>
            <h2>Geciken misafirler</h2>
            <p className="muted" style={{ marginTop: -4 }}>{rest.grace_minutes} dakikadan fazla geç kaldılar. Mesaj at; gelmeyecekse masayı boşalt.</p>
            <ul className="list">{late.map((r) => <ResLine key={r.id} r={r} tables={tables} back="/app"><WaButton phone={r.customers?.phone} text={lateText(rest.name, r)} label="Yolda mısınız?" /></ResLine>)}</ul>
          </div>
        )}
        {pending.length > 0 && (
          <div className="box">
            <h2>Onay bekleyen talepler</h2>
            <ul className="list">
              {pending.map((r) => (
                <ResLine key={r.id} r={r} tables={tables} back="/app" showDay>
                  {risk(r)}
                  {Number(r.deposit) > 0 && <WaButton phone={r.customers?.phone} text={depositText(rest.name, r, rest.deposit_note, site)} label="Kapora iste" />}
                </ResLine>
              ))}
            </ul>
          </div>
        )}
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Bugün · {fdate(t, true)}</h2>
            <Link className="btn ghost" href="/app/masa-plani?yeni=1">+ Rezervasyon</Link>
          </div>
          {next.length + seated.length > 0 ? (
            <ul className="list">{[...seated, ...next].map((r) => <ResLine key={r.id} r={r} tables={tables} back="/app">{r.status === "planli" && risk(r)}</ResLine>)}</ul>
          ) : <p className="muted">Bekleyen rezervasyon yok.</p>}
          {over.length > 0 && (
            <details style={{ marginTop: 10 }}><summary className="muted" style={{ cursor: "pointer" }}>Biten, iptal ve gelmeyen ({over.length})</summary>
              <ul className="list">{over.map((r) => <ResLine key={r.id} r={r} tables={tables} back="/app" />)}</ul>
            </details>
          )}
        </div>
        <div className="box">
          <h2>Yarın · teyit iste</h2>
          {tom.length ? (
            <ul className="list">
              {tom.map((r) => (
                <ResLine key={r.id} r={r} tables={tables} back="/app" buttons={false}>
                  {risk(r)}
                  {!r.confirmed_at && <WaButton phone={r.customers?.phone} text={confirmText(rest.name, r, site)} label="Teyit iste" />}
                </ResLine>
              ))}
            </ul>
          ) : <p className="muted">Yarın için rezervasyon yok.</p>}
          <p className="muted">Mesajdaki bağlantıdan misafir &quot;geliyorum&quot; der ya da iptal eder; sonuç burada görünür. Son güncelleme {localTime(new Date().toISOString())}.</p>
        </div>
      </div>
    </>
  );
}
