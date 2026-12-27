import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID, amount, fdate, mapLink, span, tl } from "@/lib/util";
import CheckList from "../../app/CheckList";
import Flash from "../../app/Flash";

export const metadata: Metadata = { title: "Günün işleri", robots: { index: false }, referrer: "no-referrer" };

type TJob = {
  id: string; day: string; starts_at: string; minutes: number; title: string; qty: number; unit: string | null; status: string; customer: string; district: string | null; address: string; size: string | null; address_note: string | null; note: string | null;
  customer_phone: string | null; entry: string | null; checklist: string[]; done: number[]; left: number; collected: { amount: number; method: string; handed: boolean } | null;
};
type Day = { firm: string; phone: string | null; team: string; members: string | null; today: string; active: boolean; jobs: TJob[] };

async function status(f: FormData) {
  "use server";
  const token = String(f.get("token")), st = String(f.get("status"));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_status", { p_token: token, p_job: String(f.get("job")), p_status: st });
  const msg = error || data !== "ok" ? "Kaydedilemedi. Sayfayı yenileyip tekrar dene." : st === "bitti" ? "Ellerinize sağlık, iş bitti." : st === "basladi" ? "Kolay gelsin, iş başladı." : "Geri alındı.";
  redirect(`/e/${token}?m=${encodeURIComponent(msg)}`);
}
async function collect(f: FormData) {
  "use server";
  const token = String(f.get("token")), amt = Number(String(f.get("amount") ?? "").replace(",", "."));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_collect", { p_token: token, p_job: String(f.get("job")), p_amount: Number.isFinite(amt) ? amt : -1, p_method: String(f.get("method")) });
  const msg = data === "tutar" ? "Tutar kalan borçtan fazla olamaz." : data === "teslim" ? "Bu para ofise teslim edilmiş, değiştirilemez." : error || data !== "ok" ? "Kaydedilemedi. Sayfayı yenileyip tekrar dene." : amt > 0 ? `${tl(amt)} yazıldı.` : "Tahsilat silindi.";
  redirect(`/e/${token}?m=${encodeURIComponent(msg)}`);
}
async function check(token: string, job: string, done: number[]) {
  "use server";
  const supabase = await createClient();
  const { data } = await supabase.rpc("team_check", { p_token: token, p_job: job, p_done: done });
  return data === "ok";
}

export default async function EkipSayfasi({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ m?: string }> }) {
  const { token } = await params;
  const { m } = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("team_day", { p_token: token });
  if (!data) notFound();
  const d = data as Day, todays = d.jobs.filter((j) => j.day === d.today), tomorrow = d.jobs.filter((j) => j.day !== d.today && j.status !== "bitti");
  const current = todays.find((j) => j.status === "basladi") ?? todays.find((j) => j.status === "planli");
  const hidden = (j: TJob) => <><input type="hidden" name="token" value={token} /><input type="hidden" name="job" value={j.id} /></>;
  const card = (j: TJob) => {
    const isToday = j.day === d.today, free = !todays.some((x) => x.status === "basladi");
    return (
      <section key={j.id} className={`task ${j === current ? "now" : ""}`} aria-label={`${span(j.starts_at, j.minutes)} ${j.customer}`}>
        <div className="row" style={{ marginBottom: 6 }}><span className="time">{span(j.starts_at, j.minutes)}</span>{j.status === "bitti" ? <span className="tag g">Bitti</span> : j.status === "basladi" ? <span className="tag b">Çalışılıyor</span> : j === current && <span className="tag">Sıradaki</span>}</div>
        <h3>{j.customer}</h3>
        <p style={{ margin: "4px 0" }}>{[j.title, amount(j.qty, j.unit), j.size].filter(Boolean).join(" · ")}</p>
        {j.status !== "bitti" && (
          <>
            <p style={{ margin: "4px 0" }}><b>{j.district}</b>{j.district && ", "}{j.address}</p>
            {j.entry && <p className="note" style={{ margin: "10px 0" }}>Giriş: <b>{j.entry}</b></p>}
            {(j.address_note || j.note) && <p className="note warn" style={{ margin: "10px 0" }}>{[j.address_note, j.note].filter(Boolean).join(". ")}</p>}
            <div className="btns" style={{ margin: "10px 0" }}>
              <a className="btn ghost" href={mapLink(j.district, j.address)} target="_blank" rel="noopener noreferrer">Yol tarifi</a>
              {j.customer_phone && <a className="btn ghost" href={`tel:${j.customer_phone.replace(/[^\d+]/g, "")}`}>Müşteriyi ara</a>}
            </div>
          </>
        )}
        {isToday && d.active && j.status === "planli" && (free
          ? <form action={status}>{hidden(j)}<input type="hidden" name="status" value="basladi" /><button className="big">İşe başladık</button></form>
          : <p className="muted">Önce başlayan işi bitirin.</p>)}
        {j.status === "basladi" && (
          <>
            {j.checklist.length > 0 && <CheckList key={j.id} items={j.checklist} done={j.done} save={check.bind(null, token, j.id)} />}
            {Pay(j)}
            <form action={status}>{hidden(j)}<input type="hidden" name="status" value="bitti" /><button className="big">İş bitti</button></form>
            <form action={status}>{hidden(j)}<input type="hidden" name="status" value="planli" /><button className="link">Yanlış bastım, başlamadık</button></form>
          </>
        )}
        {j.status === "bitti" && isToday && <>{Pay(j)}<form action={status}>{hidden(j)}<input type="hidden" name="status" value="basladi" /><button className="link">Bitmedi, geri al</button></form></>}
      </section>
    );
  };
  function Pay(j: TJob) {
    const due = Number(j.left) + Number(j.collected?.amount ?? 0);
    if (j.collected?.handed || (!j.collected && Number(j.left) <= 0)) return <p className="muted">{j.collected ? `${tl(j.collected.amount)} alındı, ofise teslim edildi.` : "Ödeme alınmış, para almayın."}</p>;
    return (
      <details key={JSON.stringify(j.collected)} className="line" style={{ margin: "10px 0", borderTop: "1px solid var(--line)" }}>
        <summary>{j.collected ? <><b>{tl(j.collected.amount)}</b> {j.collected.method.toLocaleLowerCase("tr")} alındı. Düzelt</> : <>Alınacak <b>{tl(j.left)}</b>. Ödeme aldıysanız yazın</>}</summary>
        <form action={collect} className="grid" style={{ marginTop: 10 }}>
          {hidden(j)}
          <label>Alınan (₺)<input name="amount" type="number" inputMode="decimal" min={0} max={due} step="0.01" required defaultValue={j.collected ? Number(j.collected.amount) : due} /></label>
          <label>Nasıl<select name="method" defaultValue={j.collected?.method ?? "Nakit"}><option>Nakit</option><option>Havale</option><option>Kart</option></select></label>
          <button className="ghost">Kaydet</button>
        </form>
      </details>
    );
  }
  return (
    <div className="field">
      <header><p style={{ margin: 0, opacity: 0.85 }}>{d.firm}</p><h1>{d.team}</h1>{d.members && <p style={{ margin: "4px 0 0" }}>{d.members}</p>}</header>
      <Flash m={m} />
      {!d.active && <p className="note warn">Bu sayfa şu an yalnızca görüntülenebilir. Firmanızla görüşün.</p>}
      <h2 style={{ fontSize: 20, margin: "0 0 10px" }}>{fdate(d.today, true)} <span className="muted">{todays.length} iş</span></h2>
      {todays.map(card)}
      {!todays.length && <p className="task">Bugün iş yok.</p>}
      {tomorrow.length > 0 && <><h2 style={{ fontSize: 20, margin: "22px 0 10px" }}>Yarın <span className="muted">{tomorrow.length} iş</span></h2>{tomorrow.map(card)}</>}
      {d.phone && <p><a className="btn ghost" href={`tel:${d.phone.replace(/[^\d+]/g, "")}`}>Ofisi ara: {d.phone}</a></p>}
      <p className="muted" style={{ fontSize: 13 }}>Bu bağlantıyı ekip dışında kimseyle paylaşmayın; müşteri adresleri görünür.</p>
    </div>
  );
}
