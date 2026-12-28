import Link from "next/link";
import { requireFirm } from "@/lib/firm";
import { MONTHS, PAYKIND, fdate, net, tl, today } from "@/lib/util";
import { addPayment, deletePayment, handOver } from "../actions";
import Flash from "../Flash";

export default async function Odemeler({ searchParams }: { searchParams: Promise<{ m?: string; ay?: string }> }) {
  const sp = await searchParams;
  const ay = /^\d{4}-\d{2}$/.test(sp.ay ?? "") ? sp.ay! : today().slice(0, 7);
  const [y, mo] = ay.split("-").map(Number);
  const next = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
  const prev = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`;
  const { supabase } = await requireFirm();
  const [{ data: pays }, { data: customers }, { data: teams }, { data: cash }] = await Promise.all([
    supabase.from("payments").select("*").gte("date", ay + "-01").lt("date", next + "-01").order("date", { ascending: false }),
    supabase.from("customers").select("id,name,company").order("name"),
    supabase.from("teams").select("id,name").order("sort"),
    supabase.from("payments").select("amount,team_id").not("team_id", "is", null).eq("method", "Nakit").is("handed_at", null),
  ]);
  const nm = new Map((customers ?? []).map((c) => [c.id, c.name]));
  const list = pays ?? [], team = new Map((teams ?? []).map((t) => [t.id, t.name])), now = new Date().toISOString();
  const wallet = (teams ?? []).map((t) => { const mine = (cash ?? []).filter((p) => p.team_id === t.id); return { t, n: mine.length, sum: mine.reduce((a, p) => a + Number(p.amount), 0) }; }).filter((w) => w.n);
  const by = (k: string) => net(list.filter((p) => p.method === k));
  const here = `/app/odemeler?ay=${ay}`;
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{MONTHS[mo - 1]} {y}</h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/odemeler?ay=${prev}`}>←</Link>
          <Link className="btn ghost" href="/app/odemeler">Bu ay</Link>
          <Link className="btn ghost" href={`/app/odemeler?ay=${next}`}>→</Link>
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Toplam</span><b>{tl(net(list))}</b></div>
        <div className="kpi"><span>Kart</span><b>{tl(by("Kart"))}</b></div>
        <div className="kpi"><span>Nakit</span><b>{tl(by("Nakit"))}</b></div>
        <div className="kpi"><span>Havale</span><b>{tl(by("Havale"))}</b></div>
        </div>
      {wallet.length > 0 && (
        <div className="box">
          <h2>Ekipteki nakit</h2>
          <ul className="list">{wallet.map(({ t, sum, n }) => <li key={t.id}><span><b>{t.name}</b> <span className="muted">{n} işten {tl(sum)}, henüz teslim etmedi</span></span><form action={handOver}><input type="hidden" name="team_id" value={t.id} /><input type="hidden" name="until" value={now} /><input type="hidden" name="back" value={here} /><button className="small">Teslim aldım</button></form></li>)}</ul>
        </div>
      )}
      <p className="muted">Ofiste ve yerinde alınan bütün ödemeler ve kaporalar buraya düşer. Fatura ya da yazarkasa raporunun yerine geçmez.</p>
      <details className="add">
        <summary className="btn">+ Ödeme al</summary>
        <div className="box">
          <form action={addPayment} className="grid">
            <input type="hidden" name="back" value={here} />
            <label>Müşteri<select name="customer_id" required>{(customers ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.company && ` (${c.company})`}</option>)}</select></label>
            <label>Tür<select name="kind"><option value="odeme">Ödeme</option><option value="iade">Müşteriye iade</option></select></label>
            <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required /></label>
            <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            <button>Kaydet</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Tarih</th><th>Müşteri</th><th>Tür</th><th>Yöntem</th><th>Tutar</th><th></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td>{fdate(p.date)}</td><td><Link href={`/app/musteriler/${p.customer_id}`}>{nm.get(p.customer_id)}</Link></td><td>{PAYKIND[p.kind]}</td><td>{p.method}{p.team_id && <span className="muted"> · {team.get(p.team_id)}{p.method === "Nakit" && (p.handed_at ? ", teslim etti" : ", ekipte")}</span>}</td><td><b>{p.kind === "iade" && "−"}{tl(p.amount)}</b></td>
                <td><form action={deletePayment}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="muted">Bu ay ödeme kaydı yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
