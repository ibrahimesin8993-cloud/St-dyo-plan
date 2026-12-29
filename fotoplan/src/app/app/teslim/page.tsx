import Link from "next/link";
import { SHOOT, requireStudio, siteUrl, type Shoot, type Totals } from "@/lib/studio";
import { STAGES, addDays, at, fdate, localDate, tl, today, ydate } from "@/lib/util";
import Flash from "../Flash";
import { DueTag, NextMessage, NextStage, customerName, day } from "../parts";

/** Çekilen her iş, teslim edilene kadar bu panoda bir sütunda durur */
export default async function Teslim({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, studio } = await requireStudio(), t = today();
  const [{ data: ss }, { data: dd }, { data: tt }, site] = await Promise.all([
    supabase.from("shoots").select(SHOOT).eq("status", "cekildi").neq("stage", "teslim").order("due_on", { nullsFirst: false }).order("starts_at"),
    supabase.from("shoots").select(SHOOT).eq("stage", "teslim").gte("delivered_at", at(addDays(t, -30), "00:00")).order("delivered_at", { ascending: false }).limit(50),
    supabase.from("shoot_totals").select("*").eq("status", "cekildi"),
    siteUrl(),
  ]);
  const list = (ss ?? []) as Shoot[], done = (dd ?? []) as Shoot[], due = new Map(((tt ?? []) as Totals[]).map((x) => [x.shoot_id, Number(x.due)])), late = list.filter((x) => x.due_on && x.due_on < t).length;
  return (
    <>
      <Flash m={m} />
      <div className="row"><h1>Teslim panosu <span className="muted">{list.length} iş{late > 0 && `, ${late} tanesi gecikti`}</span></h1></div>
      <div className="board">
        {Object.entries(STAGES).filter(([k]) => k !== "teslim").map(([k, v]) => {
          const mine = list.filter((x) => x.stage === k);
          return (
            <section key={k} aria-label={v.name}>
              <h2>{v.name} <span>{mine.length}</span></h2>
              {mine.map((x) => (
                <article key={x.id} className={x.due_on && x.due_on < t ? "late" : ""}>
                  <Link href={`/app/cekim/${x.id}`}><b>{customerName(x)}</b></Link>
                  <p>{x.title}, {fdate(day(x))}</p>
                  <p className="muted">{k === "secim" ? `${fdate(localDate(x.stage_at))} tarihinden beri bekliyor` : x.due_on ? `Teslim ${ydate(x.due_on)}` : "Süre seçimle başlar"} <DueTag x={x} /></p>
                  {x.selected.length > 0 && k !== "secim" && <p className="muted">{x.selected.length} fotoğraf seçildi</p>}
                  {k === "hazir" && (due.get(x.id) ?? 0) > 0 && <p><span className="tag r">{tl(due.get(x.id))} kaldı</span></p>}
                  <div className="btns"><NextMessage x={x} studio={studio.name} site={site} left={due.get(x.id) ?? 0} note={studio.payment_note} /><NextStage x={x} back="/app/teslim" /></div>
                </article>
              ))}
              {!mine.length && <p className="muted none">Boş</p>}
            </section>
          );
        })}
      </div>
      <div className="box">
        <h2>Son 30 günde teslim edilenler <span className="muted">{done.length}</span></h2>
        <ul className="list">{done.map((x) => <li key={x.id}><span><Link href={`/app/cekim/${x.id}`}><b>{customerName(x)}</b></Link> <span className="muted">{x.title}, {ydate(localDate(x.delivered_at!))}{x.due_on && localDate(x.delivered_at!) > x.due_on && ", geç teslim"}</span></span>{(due.get(x.id) ?? 0) > 0 && <span className="btns" style={{ alignItems: "center" }}><span className="tag r">{tl(due.get(x.id))} kaldı</span><NextMessage x={x} studio={studio.name} site={site} left={due.get(x.id)!} note={studio.payment_note} /></span>}</li>)}</ul>
        {!done.length && <p className="muted">Henüz teslim yok.</p>}
      </div>
    </>
  );
}
