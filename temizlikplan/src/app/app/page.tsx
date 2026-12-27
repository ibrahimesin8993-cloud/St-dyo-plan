import Link from "next/link";
import { JOB, requireFirm, siteUrl, type Job, type Leave, type Team, type Totals } from "@/lib/firm";
import { addDays, at, fdate, localDate, net, tl, today } from "@/lib/util";
import { handOver } from "./actions";
import Flash from "./Flash";
import { JobLine, Stars, StatusButtons, TeamPicker, WaButton, customerName, doneText, place, remindText, teamBusy, teamText, total } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, firm } = await requireFirm();
  await supabase.rpc("fill_plans", { p_firm: firm.id }); // periyodik işlerin 8 haftalık ufkunu tamamlar
  const t = today(), tomorrow = addDays(t, 1), m0 = t.slice(0, 8) + "01", now = new Date().toISOString();
  const [{ data: js }, { data: ts }, { data: ls }, { data: month }, { data: pays }, { data: st }, { data: unpaid }, { data: cash }, { data: rated }, site] = await Promise.all([
    supabase.from("jobs").select(JOB).in("status", ["talep", "planli", "basladi", "bitti"]).gte("starts_at", at(t, "00:00")).lt("starts_at", at(addDays(t, 57), "00:00")).order("starts_at"),
    supabase.from("teams").select("*").order("sort").order("name"),
    supabase.from("leaves").select("*").gte("ends", t),
    supabase.from("jobs").select("price,extra").eq("status", "bitti").gte("starts_at", at(m0, "00:00")),
    supabase.from("payments").select("amount,kind").gte("date", m0),
    supabase.from("customer_stats").select("customer_id,balance").gt("balance", 0),
    supabase.from("jobs").select(JOB).in("status", ["planli", "basladi"]).lt("starts_at", at(t, "00:00")).order("starts_at").limit(20),
    supabase.from("payments").select("amount,team_id").not("team_id", "is", null).eq("method", "Nakit").is("handed_at", null),
    supabase.from("jobs").select(JOB).not("rating", "is", null).gte("finished_at", at(addDays(t, -14), "00:00")).order("finished_at", { ascending: false }).limit(5),
    siteUrl(),
  ]);
  const jobs = (js ?? []) as Job[], teams = (ts ?? []) as Team[], leaves = (ls ?? []) as Leave[], late = (unpaid ?? []) as Job[];
  const name = new Map(teams.map((x) => [x.id, x.name]));
  const todays = jobs.filter((j) => localDate(j.starts_at) === t && j.status !== "talep"), next = jobs.filter((j) => localDate(j.starts_at) === tomorrow && j.status === "planli");
  const pending = jobs.filter((j) => j.status === "talep"), noTeam = jobs.filter((j) => !j.team_id && j.status === "planli");
  const doneToday = todays.filter((j) => j.status === "bitti");
  const { data: tot } = doneToday.length ? await supabase.from("job_totals").select("*").in("job_id", doneToday.map((j) => j.id)) : { data: [] };
  const left = (j: Job) => total(j) - Number(((tot ?? []) as Totals[]).find((x) => x.job_id === j.id)?.paid ?? 0);
  const wallet = teams.map((x) => ({ x, sum: (cash ?? []).filter((p) => p.team_id === x.id).reduce((a, p) => a + Number(p.amount), 0) })).filter((w) => w.sum > 0);
  const groups = [...teams.filter((x) => todays.some((j) => j.team_id === x.id)), ...(todays.some((j) => !j.team_id) ? [null] : [])];
  const pick = (j: Job) => <TeamPicker j={j} teams={teams} busy={teamBusy(j, teams, jobs, leaves, firm.travel_min)} back="/app" />;
  return (
    <>
      <Flash m={m} />
      <div className="row"><h1>{fdate(t, true)}</h1><div className="btns"><Link className="btn" href="/app/yeni">+ İş ekle</Link></div></div>
      <div className="kpis">
        <div className="kpi"><span>Bugünkü iş</span><b>{doneToday.length} / {todays.length}</b><span>bitti</span></div>
        <div className="kpi"><span>Bu ay biten iş</span><b>{tl((month ?? []).reduce((a, j) => a + Number(j.price) + Number(j.extra), 0))}</b><span>{(month ?? []).length} iş</span></div>
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(net(pays ?? []))}</b></div>
        <div className="kpi"><span>Alacak</span><b>{tl((st ?? []).reduce((a, d) => a + Number(d.balance), 0))}</b><span><Link href="/app/musteriler?f=borc">{(st ?? []).length} müşteri</Link></span></div>
      </div>
      {!teams.length && <div className="note warn">Önce <Link href="/app/ekipler">Ekipler</Link> sayfasından ekip ekle.</div>}
      {noTeam.length > 0 && (
        <div className="box alert">
          <h2>Ekip atanmayı bekleyen işler <span className="muted">{noTeam.length}</span></h2>
          <ul className="list">{noTeam.slice(0, 15).map((j) => <JobLine key={j.id} j={j} back="/app" buttons={false}>{pick(j)}</JobLine>)}</ul>
          {noTeam.length > 15 && <p className="muted">İlk 15 iş gösteriliyor, kalanı haftalık planda.</p>}
        </div>
      )}
      <div className="cols">
        <div className="box">
          <h2>Bugünün işleri <span className="muted">{todays.length}</span></h2>
          {groups.map((g) => (
            <div key={g?.id ?? "yok"} style={{ marginBottom: 14 }}>
              <div className="row" style={{ margin: "0 0 2px" }}><h3 style={{ fontSize: 16 }}>{g?.name ?? "Ekip atanmadı"} {g?.members && <span className="muted">{g.members}</span>}</h3>{g?.phone && <WaButton phone={g.phone} text={teamText(g, site)} label="Planı ekibe gönder" />}</div>
              <ul className="list">
                {todays.filter((j) => j.team_id === (g?.id ?? null)).map((j) => (
                  <JobLine key={j.id} j={j} back="/app" date={false} buttons={j.status !== "bitti"}>
                    {j.status === "bitti" && (left(j) > 0 ? <><span className="tag r">{tl(left(j))} kaldı</span><WaButton phone={j.customers?.phone} text={doneText(firm.name, j, left(j), site)} label="Ödeme iste" /></> : <span className="tag g">ödendi</span>)}
                  </JobLine>
                ))}
              </ul>
            </div>
          ))}
          {!todays.length && <p className="muted">Bugün iş yok.</p>}
        </div>
        {pending.length > 0 && (
          <div className="box">
            <h2>Online talepler <span className="muted">{pending.length}</span></h2>
            <ul className="list">{pending.map((j) => <JobLine key={j.id} j={j} team={j.team_id ? name.get(j.team_id) : "ekip yok"} back="/app" buttons={false}><b>{tl(total(j))}</b><StatusButtons j={j} back="/app" /></JobLine>)}</ul>
            <p className="muted">Onaylayana kadar ekibin o saati bu müşteri için tutulur.</p>
          </div>
        )}
        <div className="box">
          <h2>Yarın <span className="muted">{next.length}</span></h2>
          {next.length ? <ul className="list">{next.map((j) => <JobLine key={j.id} j={j} team={j.team_id ? name.get(j.team_id) : "ekip yok"} back="/app" buttons={false} date={false}><WaButton phone={j.customers?.phone} text={remindText(firm.name, j, site)} label="Hatırlat" /></JobLine>)}</ul> : <p className="muted">Yarın iş yok.</p>}
        </div>
        {late.length > 0 && (
          <div className="box">
            <h2>Geçmişte açık kalan işler <span className="muted">{late.length}</span></h2>
            <ul className="list">{late.map((j) => <JobLine key={j.id} j={j} team={j.team_id ? name.get(j.team_id) : null} back="/app" />)}</ul>
          </div>
        )}
        {wallet.length > 0 && (
          <div className="box">
            <h2>Ekipteki nakit</h2>
            <ul className="list">{wallet.map(({ x, sum }) => <li key={x.id}><span><b>{x.name}</b> <span className="muted">kapıda {tl(sum)} aldı</span></span><form action={handOver}><input type="hidden" name="team_id" value={x.id} /><input type="hidden" name="until" value={now} /><input type="hidden" name="back" value="/app" /><button className="small">Teslim aldım</button></form></li>)}</ul>
          </div>
        )}
        {(rated ?? []).length > 0 && (
          <div className="box">
            <h2>Son müşteri puanları</h2>
            <ul className="list">{((rated ?? []) as Job[]).map((j) => <li key={j.id}><span><Link href={`/app/is/${j.id}`}><b>{customerName(j)}</b></Link> <span className="muted">{fdate(localDate(j.starts_at))} · {[place(j.addresses), j.team_id && name.get(j.team_id)].filter(Boolean).join(" · ")}</span>{j.rating_note && <><br />“{j.rating_note}”</>}</span><Stars n={j.rating!} /></li>)}</ul>
          </div>
        )}
      </div>
    </>
  );
}
