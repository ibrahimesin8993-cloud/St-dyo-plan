import Link from "next/link";
import { requireAdmin, type Deal } from "@/lib/office";
import { KIND, fdate, monthName, tl, today } from "@/lib/util";
import { addPayment, deleteDeal, deletePayment } from "../actions";
import Flash from "../Flash";
import { WaButton, msg } from "../parts";

type Pay = { id: string; deal_id: string; side: string; amount: number; method: string; date: string };

export default async function Islemler({ searchParams }: { searchParams: Promise<{ m?: string; yil?: string }> }) {
  const { m, yil } = await searchParams;
  const { supabase, office } = await requireAdmin();
  const t = today(), y = /^20\d\d$/.test(yil ?? "") ? yil! : t.slice(0, 4), prev = String(Number(y) - 1), next = String(Number(y) + 1);
  const [{ data }, { data: ps }] = await Promise.all([
    supabase.from("deal_summary").select("*").gte("date", `${y}-01-01`).lte("date", `${y}-12-31`).order("date", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("payments").select("*, deals!inner(date)").gte("deals.date", `${y}-01-01`).lte("deals.date", `${y}-12-31`).order("date"),
  ]);
  const D = (data ?? []) as Deal[], P = (ps ?? []) as Pay[];
  const sum = (f: (d: Deal) => number) => D.reduce((a, d) => a + f(d), 0);
  const agents = [...new Set(D.map((d) => d.agent_name ?? "Danışman yok"))].map((name) => {
    const rows = D.filter((d) => (d.agent_name ?? "Danışman yok") === name);
    return { name, n: rows.length, fee: rows.reduce((a, d) => a + Number(d.fee), 0), share: rows.reduce((a, d) => a + Number(d.agent_share), 0) };
  }).sort((a, b) => b.fee - a.fee);
  const months = [...new Set(D.map((d) => d.date.slice(0, 7)))].map((k) => ({ k, rows: D.filter((d) => d.date.startsWith(k)) }));
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>İşlemler ve hizmet bedeli · {y}</h1>
        <div className="btns"><Link className="btn ghost" href={`/app/islemler?yil=${prev}`}>← {prev}</Link>{y < t.slice(0, 4) && <Link className="btn ghost" href={`/app/islemler?yil=${next}`}>{next} →</Link>}</div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Satış / kiralama</span><b>{D.filter((d) => d.kind === "satilik").length} / {D.filter((d) => d.kind === "kiralik").length}</b></div>
        <div className="kpi"><span>Hizmet bedeli (KDV hariç)</span><b>{tl(sum((d) => Number(d.fee)))}</b></div>
        <div className="kpi"><span>Danışman payları</span><b>{tl(sum((d) => Number(d.agent_share)))}</b></div>
        <div className="kpi"><span>Bekleyen alacak (KDV dahil)</span><b>{tl(sum((d) => Math.max(0, d.owner_due - d.owner_paid) + Math.max(0, d.buyer_due - d.buyer_paid)))}</b></div>
      </div>
      {agents.length > 0 && <div className="box scroll">
        <h2>Danışmanlar</h2>
        <table><thead><tr><th>Danışman</th><th>İşlem</th><th>Getirdiği bedel</th><th>Payı</th></tr></thead>
          <tbody>{agents.map((a) => <tr key={a.name}><td>{a.name}</td><td>{a.n}</td><td>{tl(a.fee)}</td><td><b>{tl(a.share)}</b></td></tr>)}</tbody></table>
        <p className="muted">Pay, KDV hariç toplam hizmet bedeli üzerinden hesaplanır; vergi ve kesintiler dahil değildir.</p>
      </div>}
      {months.map(({ k, rows }) => (
        <section key={k}>
          <h2 style={{ fontSize: 19, margin: "18px 0 10px" }}>{monthName(k)}</h2>
          {rows.map((d) => {
            const sides = [
              { side: "sahip", who: "Mal sahibi", name: d.owner_name, phone: d.owner_phone, due: Number(d.owner_due), paid: Number(d.owner_paid) },
              { side: "alici", who: d.kind === "satilik" ? "Alıcı" : "Kiracı", name: d.buyer_name, phone: d.buyer_phone, due: Number(d.buyer_due), paid: Number(d.buyer_paid) },
            ];
            const open = sides.filter((x) => x.due - x.paid > 0.005), pays = P.filter((p) => p.deal_id === d.id);
            return (
              <div className="box" key={d.id}>
                <div className="row" style={{ marginBottom: 4 }}>
                  <h2 style={{ margin: 0 }}><Link href={`/app/portfoy/${d.listing_id}`}>{d.no} · {d.title}</Link></h2>
                  <span className="muted">{KIND[d.kind]} · {tl(d.price)}{d.kind === "kiralik" && " / ay"} · {fdate(d.date)}</span>
                </div>
                <p className="muted" style={{ margin: 0 }}>Hizmet bedeli {tl(d.fee)} + %{Number(d.vat_rate)} KDV · {d.agent_name ?? "Danışman yok"} payı %{Number(d.agent_rate)}: {tl(d.agent_share)}</p>
                <ul className="list">{sides.filter((x) => x.due > 0).map((x) => {
                  const left = x.due - x.paid;
                  return <li key={x.side}><span>{x.who}: {x.name ?? "kayıtlı değil"} <span className="muted">· {tl(x.due)} (KDV dahil)</span></span>
                    <span className="btns" style={{ alignItems: "center" }}>{left > 0.005 ? <><span className="tag r">{tl(left)} kaldı</span><WaButton phone={x.phone} text={msg.debt(office.name, x.name, d.title, left)} label="Hatırlat" /></> : <span className="tag g">Ödendi</span>}</span></li>;
                })}</ul>
                {pays.length > 0 && <ul className="list">{pays.map((p) => <li key={p.id}><span className="muted">{fdate(p.date)} · {p.side === "sahip" ? "Mal sahibi" : sides[1].who} · {p.method}</span><span>{tl(p.amount)}<form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><button className="danger">sil</button></form></span></li>)}</ul>}
                {open.length > 0 && <form action={addPayment} className="grid" style={{ marginTop: 12 }} key={pays.length}>
                  <input type="hidden" name="deal_id" value={d.id} />
                  <label>Ödeyen<select name="side">{open.map((x) => <option key={x.side} value={x.side}>{x.who}</option>)}</select></label>
                  <label>Tutar (₺)<input name="amount" type="number" min={0.01} step="0.01" required defaultValue={Math.round((open[0].due - open[0].paid) * 100) / 100} /></label>
                  <label>Yöntem<select name="method"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
                  <label>Tarih<input name="date" type="date" defaultValue={t} /></label>
                  <button className="ghost">Ödeme al</button>
                </form>}
                <details style={{ marginTop: 10 }}><summary className="muted" style={{ cursor: "pointer" }}>Yanlış mı girdin?</summary>
                  <form action={deleteDeal}><input type="hidden" name="id" value={d.id} /><button className="danger">İşlemi ve ödemelerini sil, portföyü yeniden aç</button></form></details>
              </div>
            );
          })}
        </section>
      ))}
      {!D.length && <div className="note">Bu yıl kapanan işlem yok. Satış ya da kiralamayı portföy kartındaki &quot;Satıldı / Kiralandı&quot; bölümünden kaydet.</div>}
    </>
  );
}
