import Link from "next/link";
import { requireClinic } from "@/lib/clinic";
import { fdate, tl, today } from "@/lib/util";
import { addPayment, deletePayment } from "../actions";
import Flash from "../Flash";

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export default async function Odemeler({ searchParams }: { searchParams: Promise<{ m?: string; ay?: string }> }) {
  const sp = await searchParams;
  const ay = /^\d{4}-\d{2}$/.test(sp.ay ?? "") ? sp.ay! : today().slice(0, 7);
  const [y, mo] = ay.split("-").map(Number);
  const next = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
  const prev = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`;
  const { supabase } = await requireClinic();
  const [{ data: pays }, { data: clients }] = await Promise.all([
    supabase.from("payments").select("*").gte("date", ay + "-01").lt("date", next + "-01").order("date", { ascending: false }),
    supabase.from("clients").select("id,name").order("name"),
  ]);
  const nm = new Map((clients ?? []).map((c) => [c.id, c.name]));
  const list = pays ?? [];
  const by = (k: string) => list.filter((p) => p.method === k).reduce((a, p) => a + Number(p.amount), 0);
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
        <div className="kpi"><span>Toplam</span><b>{tl(list.reduce((a, p) => a + Number(p.amount), 0))}</b></div>
        <div className="kpi"><span>Kart</span><b>{tl(by("Kart"))}</b></div>
        <div className="kpi"><span>Nakit</span><b>{tl(by("Nakit"))}</b></div>
        <div className="kpi"><span>Havale</span><b>{tl(by("Havale"))}</b></div>
      </div>
      <details className="add">
        <summary className="btn">+ Ödeme al</summary>
        <div className="box">
          <form action={addPayment} className="grid">
            <input type="hidden" name="back" value={here} />
            <label>Hayvan sahibi<select name="client_id" required>{(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Tutar (₺)<input type="number" name="amount" min={1} required /></label>
            <label>Yöntem<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            <label>Açıklama<input name="note" placeholder="Ör. mama, ilaç" /></label>
            <button>Kaydet</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Tarih</th><th>Sahibi</th><th>Açıklama</th><th>Yöntem</th><th>Tutar</th><th></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td>{fdate(p.date)}</td><td><Link href={`/app/sahipler/${p.client_id}`}>{nm.get(p.client_id)}</Link></td><td>{p.note ?? ""}</td><td>{p.method}</td><td><b>{tl(p.amount)}</b></td>
                <td><form action={deletePayment}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="muted">Bu ay ödeme yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
