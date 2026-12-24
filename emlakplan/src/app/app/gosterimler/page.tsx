import Link from "next/link";
import { requireOffice, type Agent, type Viewing } from "@/lib/office";
import { SHORT_DAYS, VIEWING, addDays, fdate, isDate, localDate, localTime, monday, toISO, today } from "@/lib/util";
import { saveViewing } from "../actions";
import Flash from "../Flash";
import { AgentSelect, CustomerSelect } from "../parts";

type V = Viewing & { listings: { title: string } | null; customers: { name: string } | null; agents: { name: string } | null };

export default async function Gosterimler({ searchParams }: { searchParams: Promise<{ m?: string; d?: string; a?: string; yeni?: string; c?: string; l?: string }> }) {
  const sp = await searchParams;
  const { supabase, admin, me } = await requireOffice();
  const t = today(), start = monday(isDate(sp.d) ? sp.d : t), days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const { data: ag } = await supabase.from("agents").select("*").order("name");
  const agents = (ag ?? []) as Agent[], a = agents.find((x) => x.id === sp.a)?.id ?? "";
  let q = supabase.from("viewings").select("*, listings(title), customers(name), agents(name)").gte("starts_at", toISO(start, "00:00")).lt("starts_at", toISO(addDays(start, 7), "00:00")).neq("status", "iptal").order("starts_at");
  if (a) q = q.eq("agent_id", a);
  const [{ data }, { data: ls }, { data: cs }] = await Promise.all([
    q, supabase.from("listings").select("id,no,title").in("status", ["aktif", "kapora"]).order("no", { ascending: false }).limit(1000),
    supabase.from("customers").select("id,name,phone,agent_id").order("name").limit(1000),
  ]);
  const V = (data ?? []) as V[], C = (cs ?? []).filter((c) => admin || c.agent_id === me);
  const url = (o: Record<string, string>) => "/app/gosterimler?" + new URLSearchParams(Object.entries({ d: start, a, ...o }).filter(([, v]) => v));
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Gösterimler</h1>
        <div className="btns" style={{ alignItems: "center" }}>
          <Link className="btn ghost" href={url({ d: addDays(start, -7) })} aria-label="Önceki hafta">←</Link>
          <span>{fdate(start)} – {fdate(days[6])}</span>
          <Link className="btn ghost" href={url({ d: addDays(start, 7) })} aria-label="Sonraki hafta">→</Link>
          {start !== monday(t) && <Link href={url({ d: t })}>Bu hafta</Link>}
        </div>
      </div>
      <details className="add" open={sp.yeni === "1"} key={sp.yeni ?? "k"}>
        <summary className="btn">+ Yeni gösterim</summary>
        <div className="box">
          <form action={saveViewing}>
            <div className="fields">
              <label>Portföy<select name="listing_id" required defaultValue={sp.l ?? ""}><option value="">Portföy seç</option>{(ls ?? []).map((l) => <option key={l.id} value={l.id}>{l.no} · {l.title}</option>)}</select></label>
              <label>Müşteri<CustomerSelect list={C} value={sp.c} required /></label>
              {admin && <label>Danışman<AgentSelect agents={agents} value={me} /></label>}
              <label>Tarih<input name="date" type="date" required defaultValue={t} /></label>
              <label>Saat<input name="time" type="time" required /></label>
              <label>Süre (dk)<input name="minutes" type="number" min={10} max={240} step={5} defaultValue={45} /></label>
            </div>
            <button>Gösterimi planla</button>
          </form>
        </div>
      </details>
      {admin && agents.length > 1 && <div className="chips">{[["", "Tüm danışmanlar"], ...agents.filter((x) => x.active).map((x) => [x.id, x.name])].map(([k, v]) => <Link key={k} href={url({ a: k })} className={k === a ? "on" : ""}>{v}</Link>)}</div>}
      <div className="week">
        {days.map((d, i) => {
          const rows = V.filter((v) => localDate(v.starts_at) === d);
          return (
            <div key={d} className={`day${d === t ? " today" : ""}`}>
              <h3>{SHORT_DAYS[i]} <small>{fdate(d)}</small></h3>
              {rows.map((v) => (
                <Link key={v.id} href={`/app/gosterimler/${v.id}`} className={`appt ${v.status}`}>
                  <b>{localTime(v.starts_at)} {v.customers?.name ?? "Başka müşteri"}</b>{v.listings?.title}<br />
                  <span>{v.agents?.name ?? "Danışman yok"} · {VIEWING[v.status][0]}</span>
                </Link>
              ))}
              {!rows.length && <p className="muted">–</p>}
            </div>
          );
        })}
      </div>
    </>
  );
}
