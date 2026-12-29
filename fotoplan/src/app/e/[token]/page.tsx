import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID, daysLeft, fdate, localDate, mapLink, span } from "@/lib/util";
import CheckList from "../../app/CheckList";
import Flash from "../../app/Flash";

export const metadata: Metadata = { title: "Çekimlerim", robots: { index: false }, referrer: "no-referrer" };

type TShoot = {
  id: string; today: boolean; title: string; starts_at: string; minutes: number; place: string | null; studio_shoot: boolean; status: string; customer: string; note: string | null; includes: string[]; checklist: string[]; done: number[]; share_ok: boolean | null; customer_phone: string | null; team: string[];
};
type Day = { studio: string; phone: string | null; name: string; job: string | null; today: string; active: boolean; shoots: TShoot[] };

async function finish(f: FormData) {
  "use server";
  const token = String(f.get("token")), ok = f.get("ok") === "1";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("crew_done", { p_token: token, p_shoot: String(f.get("shoot")), p_ok: ok });
  redirect(`/e/${token}?m=${encodeURIComponent(error || data !== "ok" ? "Kaydedilemedi. Çekim saati gelmemiş olabilir, sayfayı yenileyip tekrar dene." : ok ? "Eline sağlık, çekim bitti olarak yazıldı." : "Geri alındı.")}`);
}
async function check(token: string, shoot: string, done: number[]) {
  "use server";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("crew_check", { p_token: token, p_shoot: shoot, p_done: done });
  return !error && data === "ok";
}

export default async function EkipSayfasi({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ m?: string }> }) {
  const { token } = await params, { m } = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("crew_day", { p_token: token });
  if (!data) notFound();
  const d = data as Day, now = d.shoots.filter((x) => x.today), later = d.shoots.filter((x) => !x.today);
  const card = (x: TShoot) => (
    <section key={x.id} className={`task ${x.today && x.status === "planli" ? "now" : ""}`} aria-label={x.customer}>
      <div className="row" style={{ marginBottom: 6 }}><span className="time">{!x.today && `${fdate(localDate(x.starts_at), true)}, `}{span(x.starts_at, x.minutes)}</span>{x.status === "cekildi" ? <span className="tag g">Çekildi</span> : !x.today && <span className="tag">{daysLeft(localDate(x.starts_at)).replace(" kaldı", " sonra")}</span>}</div>
      <h3>{x.customer}</h3>
      <p style={{ margin: "4px 0" }}>{x.title}{x.studio_shoot && ", stüdyoda"}</p>
      {x.place && <p style={{ margin: "4px 0" }}><b>{x.place}</b></p>}
      {x.team.length > 0 && <p className="muted" style={{ margin: "4px 0" }}>Birlikte: {x.team.join(" · ")}</p>}
      {x.note && <p className="note warn" style={{ margin: "10px 0" }}>{x.note}</p>}
      {x.includes.length > 0 && <p className="muted" style={{ margin: "4px 0" }}>Pakette: {x.includes.join(", ")}</p>}
      {x.share_ok !== true && <p className="muted" style={{ margin: "4px 0" }}><b>Paylaşım izni yok.</b> Bu çekimden hikâye ya da gönderi paylaşma.</p>}
      <div className="btns" style={{ margin: "10px 0" }}>
        {x.place && <a className="btn ghost" href={mapLink(x.place)} target="_blank" rel="noopener noreferrer">Yol tarifi</a>}
        {x.customer_phone && <a className="btn ghost" href={`tel:${x.customer_phone.replace(/[^\d+]/g, "")}`}>Müşteriyi ara</a>}
      </div>
      {x.checklist.length > 0 && (x.today ? <CheckList items={x.checklist} done={x.done} save={check.bind(null, token, x.id)} disabled={!d.active} /> : <details className="line" style={{ borderTop: "1px solid var(--line)" }}><summary>Çekim listesi, {x.checklist.length} madde</summary><ul>{x.checklist.map((i) => <li key={i}>{i}</li>)}</ul></details>)}
      {x.today && d.active && (
        <form action={finish}><input type="hidden" name="token" value={token} /><input type="hidden" name="shoot" value={x.id} /><input type="hidden" name="ok" value={x.status === "planli" ? "1" : "0"} />{x.status === "planli" ? <button className="big">Çekim bitti</button> : <button className="link">Bitmedi, geri al</button>}</form>
      )}
    </section>
  );
  return (
    <div className="field">
      <header><p style={{ margin: 0, opacity: 0.85 }}>{d.studio}</p><h1>{d.name}</h1>{d.job && <p style={{ margin: "4px 0 0" }}>{d.job}</p>}</header>
      <Flash m={m} />
      {!d.active && <p className="note warn">Bu sayfa şu an yalnızca görüntülenebilir. Stüdyoyla görüş.</p>}
      <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>Bugün <span className="muted">{fdate(d.today, true)}</span></h2>
      {now.map(card)}
      {!now.length && <p className="task">Bugün çekimin yok.</p>}
      {later.length > 0 && <><h2 style={{ fontSize: 20, margin: "22px 0 10px" }}>Sıradaki 30 gün <span className="muted">{later.length} çekim</span></h2>{later.map(card)}</>}
      {d.phone && <p><a className="btn ghost" href={`tel:${d.phone.replace(/[^\d+]/g, "")}`}>Stüdyoyu ara: {d.phone}</a></p>}
      <p className="muted" style={{ fontSize: 13 }}>Bu bağlantı sana özel, kimseyle paylaşma. Müşterinin telefonu çekimden bir gün önce görünür.</p>
    </div>
  );
}
