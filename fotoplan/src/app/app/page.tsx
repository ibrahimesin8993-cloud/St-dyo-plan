import Link from "next/link";
import { SHOOT, requireStudio, siteUrl, type Resource, type Shoot, type Totals } from "@/lib/studio";
import { addDays, at, fdate, localDate, net, stamp, tl, today, ydate } from "@/lib/util";
import Flash from "./Flash";
import { DueTag, NextMessage, NextStage, ShootLine, Stars, StatusButtons, StatusTag, WaButton, crewText, customerName, day } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, studio } = await requireStudio();
  const { data: dropped } = await supabase.rpc("expire_holds", { p_studio: studio.id });
  const t = today(), m0 = t.slice(0, 8) + "01", nm = addDays(m0, 32).slice(0, 8) + "01", tomorrow = addDays(t, 1);
  const [{ data: ahead }, { data: work }, { data: rs }, { data: tt }, { data: pays }, { data: st }, { data: rated }, { data: mon }, { data: gone }, site] = await Promise.all([
    supabase.from("shoots").select(SHOOT).in("status", ["talep", "planli"]).order("starts_at").limit(400),
    supabase.from("shoots").select(SHOOT).eq("status", "cekildi").neq("stage", "teslim").order("due_on", { nullsFirst: false }).limit(400),
    supabase.from("resources").select("*").order("sort").order("name"),
    supabase.from("shoot_totals").select("*").neq("status", "iptal"),
    supabase.from("payments").select("amount,kind").gte("date", m0).lt("date", nm),
    supabase.from("customer_stats").select("customer_id,balance").gt("balance", 0),
    supabase.from("shoots").select(SHOOT).not("rating", "is", null).order("delivered_at", { ascending: false }).limit(4),
    supabase.from("shoots").select("status").in("status", ["planli", "cekildi"]).gte("starts_at", at(m0, "00:00")).lt("starts_at", at(nm, "00:00")),
    supabase.from("shoots").select(SHOOT).eq("status", "iptal").eq("cancelled_by", "sure").gte("starts_at", at(t, "00:00")).order("created_at", { ascending: false }).limit(5),
    siteUrl(),
  ]);
  const list = (ahead ?? []) as Shoot[], work2 = (work ?? []) as Shoot[], all = (rs ?? []) as Resource[], tot = new Map(((tt ?? []) as Totals[]).map((x) => [x.shoot_id, x]));
  const who = new Map(all.map((r) => [r.id, r.name.split(" ")[0]])), crew = (x: Shoot) => x.shoot_crew.map((c) => who.get(c.resource_id)).filter(Boolean).join(", ") || "ekip yok";
  const left = (x: Shoot) => Number(tot.get(x.id)?.due ?? 0);
  const holds = list.filter((x) => x.status === "talep"), sure = list.filter((x) => x.status === "planli");
  const now = sure.filter((x) => day(x) === t), next = sure.filter((x) => day(x) === tomorrow), soon = sure.filter((x) => day(x) > tomorrow).slice(0, 8), late = sure.filter((x) => day(x) < t);
  const missing = list.filter((x) => tot.get(x.id)?.crew_missing && day(x) >= t), choosing = work2.filter((x) => x.stage === "secim"), desk = work2.filter((x) => x.stage !== "secim"), overdue = desk.filter((x) => x.due_on && x.due_on < t);
  const due = [...desk].sort((a, b) => (a.due_on ?? "").localeCompare(b.due_on ?? "") || a.starts_at.localeCompare(b.starts_at));
  const msg = (x: Shoot) => <NextMessage x={x} studio={studio.name} site={site} left={left(x)} note={studio.payment_note} />;
  return (
    <>
      <Flash m={m} />
      <div className="row"><h1>{fdate(t, true)}</h1><Link className="btn" href="/app/yeni">+ Çekim ekle</Link></div>
      <div className="kpis">
        <div className="kpi"><span>Bu ay çekim</span><b>{(mon ?? []).length}</b><span>{(mon ?? []).filter((x) => x.status === "cekildi").length} tanesi çekildi</span></div>
        <div className="kpi"><span>Kapora bekleyen gün</span><b>{holds.length}</b><span>{tl(holds.reduce((a, x) => a + Math.max(0, Number(x.deposit) - Number(tot.get(x.id)?.paid ?? 0)), 0))} kapora</span></div>
        <div className="kpi"><span>Teslim edilecek</span><b>{work2.length}</b><span><Link href="/app/teslim" style={overdue.length ? { color: "var(--bad)" } : undefined}>{overdue.length ? `${overdue.length} tanesi gecikti` : "panoyu aç"}</Link></span></div>
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(net(pays ?? []))}</b></div>
        <div className="kpi"><span>Alacak</span><b>{tl((st ?? []).reduce((a, d) => a + Number(d.balance), 0))}</b><span><Link href="/app/musteriler?f=borc">{(st ?? []).length} müşteri</Link></span></div>
      </div>
      {!all.some((r) => r.kind === "kisi" && r.active) && <div className="note warn">Önce <Link href="/app/ekip">Ekip</Link> sayfasından çekime giden kişileri ekle.</div>}
      {/\[.+?\]/.test(studio.terms ?? "") && <div className="note warn">Sözleşme metninde doldurulmamış [köşeli parantez] var, müşteri de böyle görüyor. <Link href="/app/ayarlar#sozlesme">Kendi koşulunu yaz</Link></div>}
      {Number(dropped) > 0 && <div className="note warn">Kaporası gelmeyen {dropped} gün boşaldı.</div>}
      {holds.length > 0 && (
        <div className="box alert">
          <h2>Kapora bekleyen günler <span className="muted">{holds.length}</span></h2>
          <ul className="list">{holds.slice(0, 12).map((x) => (
            <ShootLine key={x.id} x={x} crew={crew(x)}>
              {x.source === "online" && <span className="tag">internetten</span>}
              <span className="muted">{tl(x.deposit)}{x.hold_until && `, son ${stamp(x.hold_until)}`}</span>
              {msg(x)}<Link className="btn small" href={`/app/cekim/${x.id}#hesap`}>Kapora geldi</Link>
            </ShootLine>
          ))}</ul>
          <p className="muted">Süre dolana kadar gün bu müşteri için tutulur. Kapora gelmezse gün kendiliğinden boşalır.</p>
        </div>
      )}
      {missing.length > 0 && (
        <div className="box alert">
          <h2>Ekibi eksik çekimler <span className="muted">{missing.length}</span></h2>
          <ul className="list">{missing.slice(0, 12).map((x) => <ShootLine key={x.id} x={x}><span className="muted">{tot.get(x.id)!.people} / {x.people} kişi{x.needs_room && !tot.get(x.id)!.rooms && ", salon yok"}</span><Link className="btn small" href={`/app/cekim/${x.id}#ekip`}>Ekip seç</Link></ShootLine>)}</ul>
        </div>
      )}
      <div className="cols">
        <div className="box">
          <h2>Bugünün çekimleri <span className="muted">{now.length}</span></h2>
          <ul className="list">{now.map((x) => <ShootLine key={x.id} x={x} crew={crew(x)} date={false}><StatusButtons x={x} back="/app" /></ShootLine>)}</ul>
          {!now.length && <p className="muted">Bugün çekim yok.</p>}
          {next.length > 0 && <><h3 style={{ fontSize: 16, marginTop: 14 }}>Yarın</h3><ul className="list">{next.map((x) => <ShootLine key={x.id} x={x} crew={crew(x)} date={false}>{msg(x)}</ShootLine>)}</ul></>}
        </div>
        <div className="box">
          <h2>Sıradaki teslimler <span className="muted">{desk.length}</span></h2>
          <ul className="list">{due.slice(0, 7).map((x) => <li key={x.id}><span><Link href={`/app/cekim/${x.id}`}><b>{customerName(x)}</b></Link> <span className="muted">{x.title}{x.due_on && `, ${ydate(x.due_on)}`}</span><br /><StatusTag x={x} /> <DueTag x={x} /></span><NextStage x={x} back="/app" /></li>)}</ul>
          {!desk.length ? <p className="muted">Masada iş yok.</p> : desk.length > 7 && <p><Link href="/app/teslim">Hepsini teslim panosunda gör</Link></p>}
        </div>
        {choosing.length > 0 && (
          <div className="box">
            <h2>Müşteriden seçim bekleniyor <span className="muted">{choosing.length}</span></h2>
            <ul className="list">{choosing.slice(0, 7).map((x) => <li key={x.id}><span><Link href={`/app/cekim/${x.id}`}><b>{customerName(x)}</b></Link> <span className="muted">{x.title}, {fdate(localDate(x.stage_at))} tarihinden beri</span></span>{msg(x)}</li>)}</ul>
          </div>
        )}
        <div className="box">
          <h2>Yaklaşan çekimler</h2>
          {soon.length ? <ul className="list">{soon.map((x) => <ShootLine key={x.id} x={x} crew={crew(x)}>{!x.agreed_at && <span className="tag w">sözleşme onaysız</span>}</ShootLine>)}</ul> : <p className="muted">İki günden sonrası için kesinleşmiş çekim yok.</p>}
          <p><Link href="/app/takvim">Takvimi aç</Link></p>
        </div>
        {late.length > 0 && (
          <div className="box">
            <h2>Günü geçti, işaretlenmedi <span className="muted">{late.length}</span></h2>
            <ul className="list">{late.map((x) => <ShootLine key={x.id} x={x}><StatusButtons x={x} back="/app" /></ShootLine>)}</ul>
          </div>
        )}
        {(gone ?? []).length > 0 && (
          <div className="box">
            <h2>Kaporası gelmediği için düşenler</h2>
            <ul className="list">{((gone ?? []) as Shoot[]).map((x) => <ShootLine key={x.id} x={x}><StatusButtons x={x} back="/app" /></ShootLine>)}</ul>
          </div>
        )}
        {all.some((r) => r.kind === "kisi" && r.phone && now.concat(next).some((x) => x.shoot_crew.some((c) => c.resource_id === r.id))) && (
          <div className="box">
            <h2>Ekibe haber ver</h2>
            <ul className="list">{all.filter((r) => r.kind === "kisi" && r.phone && now.concat(next).some((x) => x.shoot_crew.some((c) => c.resource_id === r.id))).map((r) => <li key={r.id}><span><b>{r.name}</b> <span className="muted">bugün ve yarın {now.concat(next).filter((x) => x.shoot_crew.some((c) => c.resource_id === r.id)).length} çekim</span></span><WaButton phone={r.phone} text={crewText(r, site)} label="Programı gönder" /></li>)}</ul>
          </div>
        )}
        {(rated ?? []).length > 0 && (
          <div className="box">
            <h2>Son müşteri puanları</h2>
            <ul className="list">{((rated ?? []) as Shoot[]).map((x) => <li key={x.id}><span><Link href={`/app/cekim/${x.id}`}><b>{customerName(x)}</b></Link> <span className="muted">{x.title}</span>{x.rating_note && <><br />“{x.rating_note}”</>}</span><Stars n={x.rating!} /></li>)}</ul>
          </div>
        )}
      </div>
    </>
  );
}
