import Link from "next/link";
import { requireCenter } from "@/lib/center";
import { addMonths, fdate, monthRange, tl, today } from "@/lib/util";
import { addPayment, deletePayment } from "../actions";
import Flash from "../Flash";
import { WaButton, balances, msg } from "../parts";

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export default async function Odemeler({ searchParams }: { searchParams: Promise<{ m?: string; ay?: string }> }) {
  const sp = await searchParams;
  const t = today();
  const ay = /^\d{4}-\d{2}$/.test(sp.ay ?? "") ? sp.ay! : t.slice(0, 7);
  const [from, to] = monthRange(ay);
  const [y, mo] = ay.split("-").map(Number);
  const { supabase, center } = await requireCenter();
  const [{ data: pays }, { data: students }, { data: monthInst }, { data: dueInst }, { data: allPays }] = await Promise.all([
    supabase.from("payments").select("*").gte("date", from).lt("date", to).order("date", { ascending: false }),
    supabase.from("students").select("id,name,parent_name,parent_phone,status").order("name"),
    supabase.from("installments").select("id,student_id,amount,due_date,note").gte("due_date", from).lt("due_date", to).order("due_date"),
    supabase.from("installments").select("student_id,amount,due_date").lte("due_date", t),
    supabase.from("payments").select("student_id,amount"),
  ]);
  const st = new Map((students ?? []).map((s) => [s.id, s]));
  const bal = balances(dueInst ?? [], allPays ?? [], t);
  const list = pays ?? [];
  const by = (k: string) => list.filter((p) => p.method === k).reduce((a, p) => a + Number(p.amount), 0);
  const expected = (monthInst ?? []).reduce((a, i) => a + Number(i.amount), 0);
  const here = `/app/odemeler?ay=${ay}`;
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{MONTHS[mo - 1]} {y}</h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/odemeler?ay=${addMonths(ay, -1)}`}>←</Link>
          <Link className="btn ghost" href="/app/odemeler">Bu ay</Link>
          <Link className="btn ghost" href={`/app/odemeler?ay=${addMonths(ay, 1)}`}>→</Link>
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Tahsilat</span><b>{tl(list.reduce((a, p) => a + Number(p.amount), 0))}</b></div>
        <div className="kpi"><span>Bu ay vadeli taksit</span><b>{tl(expected)}</b></div>
        <div className="kpi"><span>Nakit</span><b>{tl(by("Nakit"))}</b></div>
        <div className="kpi"><span>Kart</span><b>{tl(by("Kart"))}</b></div>
        <div className="kpi"><span>Havale</span><b>{tl(by("Havale"))}</b></div>
      </div>
      <details className="add">
        <summary className="btn">+ Ödeme al</summary>
        <div className="box">
          <form action={addPayment} className="grid">
            <input type="hidden" name="back" value={here} />
            <label>Öğrenci<select name="student_id" required>{(students ?? []).filter((s) => s.status !== "ayrildi").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <label>Tutar (₺)<input type="number" name="amount" min={1} required /></label>
            <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={t} /></label>
            <button>Kaydet</button>
          </form>
        </div>
      </details>
      <div className="grid2">
        <div className="box scroll">
          <h2>Alınan ödemeler</h2>
          <table>
            <thead><tr><th>Tarih</th><th>Öğrenci</th><th>Yöntem</th><th>Tutar</th><th></th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>{fdate(p.date)}</td><td><Link href={`/app/ogrenciler/${p.student_id}`}>{st.get(p.student_id)?.name}</Link></td><td>{p.method}</td><td><b>{tl(p.amount)}</b></td>
                  <td><form action={deletePayment}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={5} className="muted">Bu ay ödeme yok.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="box">
          <h2>Bu ayın taksitleri</h2>
          <ul className="list">
            {(monthInst ?? []).map((i) => {
              const s = st.get(i.student_id);
              const b = bal.get(i.student_id) ?? 0;
              return (
                <li key={i.id} style={{ flexWrap: "wrap" }}>
                  <span>{fdate(i.due_date)} · <Link href={`/app/ogrenciler/${i.student_id}`}>{s?.name}</Link> <b>{tl(i.amount)}</b></span>
                  {b > 0
                    ? <span className="btns" style={{ alignItems: "center" }}><span className="tag r">{tl(b)} gecikmiş</span><WaButton phone={s?.parent_phone} text={msg.debt(center.name, s?.parent_name ?? null, s?.name ?? "", b)} label="Hatırlat" /></span>
                    : <span className="tag g">{i.due_date > t ? "Vadesi gelmedi" : "Ödendi"}</span>}
                </li>
              );
            })}
            {!monthInst?.length && <li className="muted">Bu ay vadesi gelen taksit yok. Öğrenci kartından taksit planı oluşturabilirsin.</li>}
          </ul>
        </div>
      </div>
    </>
  );
}
