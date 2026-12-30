import Link from "next/link";
import { HEARING_Q, TASK_Q, members, requireOffice, type DayOff, type Filing, type Hearing, type Meeting, type Task } from "@/lib/office";
import { HEARING, MONTHS, SHORT_DAYS, addDays, addMonth, at, fdate, hasLaw, hasTax, hour, isMonth, localDate, today, weekday } from "@/lib/util";
import { addTask, deleteTask, moveTask } from "../actions";
import Flash from "../Flash";
import { Assignee, TaskLine } from "../parts";

type Ev = { id: string; day: string; time?: string; cls: string; title: string; sub: string; href: string; who: string | null; done?: boolean };
const FIXED: Record<string, string> = { "01-01": "Yılbaşı", "04-23": "23 Nisan", "05-01": "1 Mayıs", "05-19": "19 Mayıs", "07-15": "15 Temmuz", "08-30": "30 Ağustos", "10-29": "29 Ekim" };

export default async function Takvim({ searchParams }: { searchParams: Promise<{ ay?: string; kisi?: string; m?: string }> }) {
  const sp = await searchParams, t = today(), ay = isMonth(sp.ay) ? sp.ay : t.slice(0, 7), first = ay + "-01", last = addDays(addMonth(ay, 1) + "-01", -1);
  const from = addDays(first, -weekday(first)), days: string[] = [];
  for (let d = from; d <= last || weekday(d) !== 0; d = addDays(d, 1)) days.push(d);
  const end = days[days.length - 1], { supabase, office } = await requireOffice(), tax = hasTax(office.kind), law = hasLaw(office.kind);
  const [team, { data: hs }, { data: ts }, { data: fs }, { data: ms }, { data: off }, { data: cl }] = await Promise.all([
    members(supabase),
    supabase.from("hearings").select(HEARING_Q).neq("status", "iptal").gte("starts_at", at(from, "00:00")).lt("starts_at", at(addDays(end, 1), "00:00")).order("starts_at"),
    supabase.from("tasks").select(TASK_Q).gte("due_on", from).lte("due_on", end).order("due_on"),
    supabase.from("filings").select("name, due_on, status, assignee").neq("status", "yok").gte("due_on", from).lte("due_on", end).limit(5000),
    supabase.from("meetings").select("*").in("status", ["talep", "onayli", "geldi"]).gte("starts_at", at(from, "00:00")).lt("starts_at", at(addDays(end, 1), "00:00")).order("starts_at"),
    supabase.from("days_off").select("*").lte("starts", end).gte("ends", from),
    supabase.from("clients").select("id,name").eq("active", true).order("name"),
  ]);
  const tasks = (ts ?? []) as Task[], who = team.find((x) => x.user_id === sp.kisi), evs: Ev[] = [];
  for (const h of (hs ?? []) as Hearing[]) evs.push({ id: h.id, day: localDate(h.starts_at), time: hour(h.starts_at), cls: "durusma", title: h.matters?.clients?.name ?? "", sub: [HEARING[h.kind], h.place || h.matters?.court].filter(Boolean).join(", "), href: `/app/dosyalar/${h.matter_id}`, who: h.assignee ?? h.matters?.assignee ?? null, done: h.status === "yapildi" });
  for (const m of (ms ?? []) as Meeting[]) evs.push({ id: m.id, day: localDate(m.starts_at), time: hour(m.starts_at), cls: "gorusme", title: m.name, sub: m.status === "talep" ? "onay bekliyor" : m.topic || "görüşme", href: "/app/gorusmeler", who: m.user_id, done: m.status === "geldi" });
  for (const x of tasks) evs.push({ id: x.id, day: x.due_on, cls: x.kind, title: x.title, sub: x.clients?.name ?? "", href: x.matter_id ? `/app/dosyalar/${x.matter_id}` : x.client_id ? `/app/muvekkiller/${x.client_id}` : "#isler", who: x.assignee, done: !!x.done_at });
  const g = new Map<string, { day: string; name: string; all: number; done: number }>();
  for (const f of (fs ?? []) as Pick<Filing, "name" | "due_on" | "status" | "assignee">[]) { if (who && f.assignee !== who.user_id) continue; const k = f.due_on + f.name, v = g.get(k) ?? { day: f.due_on, name: f.name, all: 0, done: 0 }; v.all++; if (f.status === "verildi") v.done++; g.set(k, v); }
  for (const [k, v] of g) evs.push({ id: k, day: v.day, cls: "beyan", title: v.name, sub: `${v.done} / ${v.all} verildi`, href: `/app/beyanname?ay=${v.day.slice(0, 7)}&tur=${encodeURIComponent(v.name)}`, who: who?.user_id ?? null, done: v.done === v.all });
  const list = evs.filter((x) => !who || x.who === who.user_id), q = (a: string, k = who?.user_id) => `/app/takvim?ay=${a}${k ? `&kisi=${k}` : ""}`, [y, mo] = ay.split("-").map(Number), leaves = (off ?? []) as DayOff[], here = q(ay);
  const mine = tasks.filter((x) => x.due_on.startsWith(ay) && (!who || x.assignee === who.user_id));
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1>{MONTHS[mo - 1]} {y}</h1>
        <div className="btns"><Link className="btn ghost" href={q(addMonth(ay, -1))} aria-label="Önceki ay">←</Link><Link className="btn ghost" href={q(t.slice(0, 7))}>Bu ay</Link><Link className="btn ghost" href={q(addMonth(ay, 1))} aria-label="Sonraki ay">→</Link></div>
      </div>
      {team.length > 1 && <div className="chips"><Link className={who ? "" : "on"} href={q(ay, "")}>Herkes</Link>{team.map((x) => <Link key={x.user_id} className={who?.user_id === x.user_id ? "on" : ""} href={q(ay, x.user_id)}>{x.name}</Link>)}</div>}
      <div className="month">
        {SHORT_DAYS.map((d) => <div key={d} className="hd">{d}</div>)}
        {days.map((d) => {
          const l = list.filter((x) => x.day === d), hol = FIXED[d.slice(5)] ?? leaves.find((o) => o.starts <= d && o.ends >= d)?.name;
          return (
            <div key={d} className={`cell ${d.startsWith(ay) ? "" : "out"} ${hol ? "off" : ""} ${d === t ? "today" : ""} ${l.length || hol || d === t ? "" : "empty"}`}>
              <div className="no"><b>{Number(d.slice(8))}</b><span className="wd">{fdate(d, true)}</span></div>
              {hol && <small className="lv">{hol}</small>}
              {l.map((x) => <Link key={x.id} href={x.href} className={`jobc ${x.cls} ${x.done ? "bitti" : ""}`} title={`${x.title} · ${x.sub}`}><b>{x.time} {x.title}</b>{x.sub && <span>{x.sub}</span>}</Link>)}
            </div>
          );
        })}
      </div>
      <div className="legend">{law && <><span className="durusma">Duruşma, keşif</span><span className="sure">Yasal süre</span></>}{tax && <span className="beyan">Beyanname</span>}<span className="gorusme">Görüşme ve iş</span></div>
      <div className="grid2" id="isler">
        <div className="box">
          <h2>{MONTHS[mo - 1]} işleri ve süreleri</h2>
          <ul className="list">{mine.map((x) => (
            <TaskLine key={x.id} x={x} team={team} back={here}>
              <details><summary className="more">Değiştir</summary>
                <form action={moveTask} className="btns" style={{ alignItems: "end" }}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="back" value={here} /><label>Son gün<input type="date" name="due_on" required defaultValue={x.due_on} /></label><Assignee team={team} value={x.assignee} /><button className="ghost">Kaydet</button></form>
                <form action={deleteTask}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="back" value={here} /><button className="danger">Sil</button></form>
              </details>
            </TaskLine>
          ))}</ul>
          {!mine.length && <p className="muted">Bu ay yazılmış iş ya da süre yok.</p>}
        </div>
        <div className="box" id="yeni">
          <h2>İş ekle</h2>
          <form action={addTask}>
            <input type="hidden" name="back" value={here} />
            <label>Ne yapılacak?<input name="title" required minLength={2} maxLength={160} placeholder="Ör. kira sözleşmesini hazırla" /></label>
            <div className="fields"><label>Son gün<input type="date" name="due_on" required defaultValue={ay === t.slice(0, 7) ? t : first} /></label><Assignee team={team} /><label>Müvekkil<select name="client_id"><option value="">Büro işi</option>{(cl ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
            <button>İşi ekle</button>
          </form>
          {law && <p className="muted" style={{ marginBottom: 0 }}>Tebliğden hesaplanacak yasal süreyi dosyanın sayfasından ekle; e-tebligat, adli tatil ve bayramlar hesaba katılır.</p>}
        </div>
      </div>
    </>
  );
}
