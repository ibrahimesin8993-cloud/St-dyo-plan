import Link from "next/link";
import { FILING_Q, HEARING_Q, TASK_Q, members, requireOffice, siteUrl, type Client, type Filing, type Hearing, type Meeting, type Stats, type Task } from "@/lib/office";
import { MONTHS, addDays, addMonth, at, fdate, hasLaw, hasTax, hour, localDate, net, periodName, tl, today, waLink } from "@/lib/util";
import Flash from "./Flash";
import { DueTag, HearingLine, MeetingButtons, TaskLine, WaButton, debtText } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, office, owner } = await requireOffice();
  await supabase.rpc("fill_office", { p_office: office.id });
  const t = today(), ay = t.slice(0, 7), soon = addDays(t, 10), week = addDays(t, 7), tax = hasTax(office.kind), law = hasLaw(office.kind);
  const [team, { data: fs }, { data: hs }, { data: ts }, { data: ms }, { data: ds }, { data: st }, { data: cs }, { data: pays }, { data: off }, site] = await Promise.all([
    members(supabase),
    supabase.from("filings").select(FILING_Q).neq("status", "yok").gte("due_on", addDays(t, -30)).lte("due_on", addDays(t, 31)).order("due_on").limit(5000),
    supabase.from("hearings").select(HEARING_Q).eq("status", "planli").lt("starts_at", at(addDays(t, 15), "00:00")).order("starts_at").limit(200),
    supabase.from("tasks").select(TASK_Q).is("done_at", null).lte("due_on", addDays(t, 14)).order("due_on").limit(200),
    supabase.from("meetings").select("*").in("status", ["talep", "onayli"]).gte("starts_at", at(t, "00:00")).order("starts_at").limit(100),
    supabase.from("doc_items").select("client_id, period, sent_at").is("got_at", null).limit(5000),
    supabase.from("client_stats").select("*").eq("active", true),
    supabase.from("clients").select("*").eq("active", true).order("name"),
    supabase.from("payments").select("amount,kind").gte("date", ay + "-01").lt("date", addMonth(ay, 1) + "-01"),
    supabase.from("days_off").select("starts").eq("official", true).order("starts", { ascending: false }).limit(1),
    siteUrl(),
  ]);
  const filings = (fs ?? []) as Filing[], open = filings.filter((x) => x.status !== "verildi"), late = open.filter((x) => x.due_on < t), hearings = (hs ?? []) as Hearing[], tasks = (ts ?? []) as Task[], meetings = (ms ?? []) as Meeting[], stats = (st ?? []) as Stats[], clients = new Map(((cs ?? []) as Client[]).map((c) => [c.id, c]));
  // Yaklaşan beyannameler: tür + dönem başına ilerleme
  const groups = new Map<string, { name: string; period: string; every: string; due: string; all: number; done: number; ready: number }>();
  for (const x of filings.filter((y) => y.due_on >= t)) {
    const k = `${x.duty_type_id}|${x.period}|${x.due_on}`, g = groups.get(k) ?? { name: x.name, period: x.period, every: x.every, due: x.due_on, all: 0, done: 0, ready: 0 };
    g.all++; if (x.status === "verildi") g.done++; if (x.status === "hazir") g.ready++; groups.set(k, g);
  }
  const next = [...groups.values()].filter((g) => g.done < g.all).slice(0, 8);
  const day = (h: Hearing) => localDate(h.starts_at), now = hearings.filter((h) => day(h) === t), ahead = hearings.filter((h) => day(h) > t), stale = hearings.filter((h) => day(h) < t), reqs = meetings.filter((x) => x.status === "talep"), todayMeet = meetings.filter((x) => x.status === "onayli" && localDate(x.starts_at) === t);
  const sure = tasks.filter((x) => x.kind === "sure"), todo = tasks.filter((x) => x.kind === "is"), debt = stats.filter((x) => Number(x.overdue) > 0).sort((a, b) => b.overdue - a.overdue);
  const missing = new Map<string, number>(); for (const d of ds ?? []) if (clients.has(d.client_id)) missing.set(d.client_id, (missing.get(d.client_id) ?? 0) + 1);
  const dueWeek = open.filter((x) => x.due_on >= t && x.due_on <= week).length, critical = sure.filter((x) => x.due_on <= addDays(t, 3)).length, lastOff = (off ?? [])[0]?.starts as string | undefined, nextYear = String(Number(t.slice(0, 4)) + (Number(t.slice(5, 7)) >= 10 ? 1 : 0));
  const empty = !clients.size, [, mo, dd] = t.split("-").map(Number);
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <div className="dayhead"><span className="d">{dd}</span><div><h1>{MONTHS[mo - 1]}, {fdate(t, true).split(" ")[2]}</h1><p className="muted">{[law && `${now.length} duruşma`, `${todayMeet.length} görüşme`, tax && `bugün son gün: ${open.filter((x) => x.due_on === t).length} beyanname`].filter(Boolean).join(" · ")}</p></div></div>
        <div className="btns"><Link className="btn" href="/app/muvekkiller#yeni">+ Müvekkil</Link>{law && <Link className="btn ghost" href="/app/dosyalar#yeni">+ Dosya</Link>}</div>
      </div>
      <div className="kpis">
        {tax && <div className="kpi"><span>7 gün içinde beyanname</span><b>{dueWeek}</b><span><Link href="/app/beyanname" style={late.length ? { color: "var(--bad)" } : undefined}>{late.length ? `${late.length} tanesinin günü geçti` : "listeyi aç"}</Link></span></div>}
        {tax && <div className="kpi"><span>Evrakı eksik müvekkil</span><b>{missing.size}</b><span><Link href="/app/evrak">evrak listesi</Link></span></div>}
        {law && <div className="kpi"><span>7 gün içinde duruşma</span><b>{hearings.filter((h) => day(h) >= t && day(h) <= week).length}</b><span><Link href="/app/takvim">takvimi aç</Link></span></div>}
        {law && <div className="kpi"><span>3 gün içinde biten süre</span><b style={critical ? { color: "var(--bad)" } : undefined}>{critical}</b><span>{sure.length} tanesi 14 gün içinde</span></div>}
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(net(pays ?? []))}</b></div>
        <div className="kpi"><span>Günü geçen alacak</span><b>{tl(debt.reduce((a, x) => a + Number(x.overdue), 0))}</b><span><Link href="/app/ucretler">{debt.length} müvekkil</Link></span></div>
      </div>
      {empty && <div className="note">Başlamak için <Link href="/app/muvekkiller#yeni">ilk müvekkilini ekle</Link>. {tax ? "Beyannameleri, evrak listesi ve aylık ücreti kendiliğinden açılır." : "Sonra dosyasını aç, duruşma ve süreler burada görünür."}</div>}
      {owner && (!lastOff || lastOff.slice(0, 4) < nextYear) && <div className="note warn">{nextYear} dinî bayramları girilmemiş. Son günlerin doğru kayması için <Link href="/app/ekip#tatil">tatilleri ekle</Link>.</div>}
      {late.length > 0 && (
        <div className="box alert">
          <h2>Günü geçti, verildi denmedi <span className="muted">{late.length}</span></h2>
          <ul className="list">{late.slice(0, 8).map((x) => <li key={x.id}><span><Link href={`/app/muvekkiller/${x.client_id}`}><b>{x.clients?.name}</b></Link> <span className="muted">{x.name}, {periodName(x.period, x.every)}</span></span><span className="btns"><DueTag d={x.due_on} /><Link href={`/app/beyanname?ay=${x.due_on.slice(0, 7)}&durum=acik`}>Aç</Link></span></li>)}</ul>
        </div>
      )}
      {reqs.length > 0 && (
        <div className="box alert">
          <h2>Görüşme talepleri <span className="muted">{reqs.length}</span></h2>
          <ul className="list">{reqs.map((x) => <li key={x.id}><span><b>{x.name}</b> <span className="muted">{[x.phone, x.topic, `${fdate(localDate(x.starts_at), true)} ${hour(x.starts_at)}`, team.find((u) => u.user_id === x.user_id)?.name].filter(Boolean).join(" · ")}</span></span><MeetingButtons x={x} back="/app" office={office.name} site={site} address={office.address} /></li>)}</ul>
        </div>
      )}
      <div className="cols">
        {law && (
          <div className="box">
            <h2>Süresi dolan işlemler <span className="muted">14 gün</span></h2>
            <ul className="list">{sure.map((x) => <TaskLine key={x.id} x={x} team={team} back="/app" />)}</ul>
            {!sure.length && <p className="muted">İki hafta içinde biten yasal süre yok.</p>}
          </div>
        )}
        {law && (
          <div className="box">
            <h2>Duruşmalar</h2>
            {now.length > 0 && <><h3 style={{ fontSize: 16 }}>Bugün</h3><ul className="list">{now.map((h) => <HearingLine key={h.id} h={h} team={team} office={office.name} site={site} date={false} />)}</ul></>}
            {ahead.length > 0 ? <ul className="list">{ahead.slice(0, 8).map((h) => <HearingLine key={h.id} h={h} team={team} office={office.name} site={site} />)}</ul> : !now.length && <p className="muted">Önümüzdeki iki haftada duruşma yok.</p>}
            {stale.length > 0 && <p className="note warn" style={{ margin: "12px 0 0" }}>{stale.length} duruşmanın sonucu yazılmadı: {stale.slice(0, 4).map((h, i) => <span key={h.id}>{i > 0 && ", "}<Link href={`/app/dosyalar/${h.matter_id}`}>{h.matters?.title}</Link></span>)}</p>}
          </div>
        )}
        {tax && (
          <div className="box">
            <h2>Sıradaki beyannameler</h2>
            {next.map((g) => (
              <div className="prog" key={g.name + g.period + g.due}>
                <div className="t"><span><Link href={`/app/beyanname?ay=${g.due.slice(0, 7)}&tur=${encodeURIComponent(g.name)}`}><b>{g.name}</b></Link> <span className="muted">{periodName(g.period, g.every)}, {fdate(g.due)}</span></span><DueTag d={g.due} /></div>
                <div className="meter"><i style={{ width: `${(g.done / g.all) * 100}%` }} /></div>
                <span className="muted">{g.done} / {g.all} verildi{g.ready > 0 && `, ${g.ready} hazır`}</span>
              </div>
            ))}
            {!next.length && <p className="muted">Bekleyen beyanname yok.</p>}
          </div>
        )}
        {tax && missing.size > 0 && (
          <div className="box">
            <h2>Evrak bekleniyor <span className="muted">{missing.size}</span></h2>
            <ul className="list">{[...missing].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([id, n]) => <li key={id}><span><Link href={`/app/muvekkiller/${id}`}><b>{clients.get(id)?.name}</b></Link></span><span className="muted">{n} evrak eksik</span></li>)}</ul>
            <p><Link href="/app/evrak">Hatırlatma gönder</Link></p>
          </div>
        )}
        {todayMeet.length > 0 && (
          <div className="box">
            <h2>Bugünün görüşmeleri</h2>
            <ul className="list">{todayMeet.map((x) => <li key={x.id}><span><b>{hour(x.starts_at)}</b> {x.name} <span className="muted">{x.topic}</span></span><MeetingButtons x={x} back="/app" office={office.name} site={site} address={office.address} /></li>)}</ul>
          </div>
        )}
        <div className="box">
          <h2>Yapılacaklar</h2>
          <ul className="list">{todo.map((x) => <TaskLine key={x.id} x={x} team={team} back="/app" />)}</ul>
          {!todo.length && <p className="muted">İki hafta içinde bitmesi gereken iş yok.</p>}
          <p><Link href={`/app/takvim?ay=${soon.slice(0, 7)}#yeni`}>İş ekle</Link></p>
        </div>
        {debt.length > 0 && (
          <div className="box">
            <h2>Ücreti gecikenler <span className="muted">{debt.length}</span></h2>
            <ul className="list">{debt.slice(0, 7).map((x) => { const c = clients.get(x.client_id); return c && <li key={x.client_id}><span><Link href={`/app/muvekkiller/${c.id}`}><b>{c.name}</b></Link> <span className="muted">{tl(x.overdue)}</span></span><WaButton href={waLink(c.phone, debtText(office.name, c, Number(x.overdue), office.payment_note, site))} label="Hatırlat" /></li>; })}</ul>
          </div>
        )}
      </div>
    </>
  );
}
