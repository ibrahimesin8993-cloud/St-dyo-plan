import Link from "next/link";
import { requireOffice, type Summary } from "@/lib/school";
import { addMonths, fdate, tl, today } from "@/lib/util";
import { addPayment, deletePayment } from "../actions";
import Flash from "../Flash";
import { WaButton, msg } from "../parts";

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export default async function Odemeler({ searchParams }: { searchParams: Promise<{ m?: string; ay?: string }> }) {
  const sp = await searchParams;
  const t = today();
  const ay = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.ay ?? "") ? sp.ay! : t.slice(0, 7);
  const from = ay + "-01", to = addMonths(from, 1);
  const [y, mo] = ay.split("-").map(Number);
  const { supabase, school } = await requireOffice();
  const [{ data: pays }, { data: students }, { data: inst }, { data: sums }] = await Promise.all([
    supabase.from("payments").select("*").gte("date", from).lt("date", to).order("date", { ascending: false }),
    supabase.from("students").select("id,name,phone").neq("status", "aday").order("name"),
    supabase.from("installments").select("amount").gte("due_date", from).lt("due_date", to),
    supabase.from("student_summary").select("student_id,overdue").gt("overdue", 0).order("overdue", { ascending: false }),
  ]);
  const st = new Map((students ?? []).map((s) => [s.id, s]));
  const list = pays ?? [];
  const debts = (sums ?? []) as Summary[];
  const sum = (l: { amount: number }[]) => l.reduce((a, p) => a + Number(p.amount), 0);
  const by = (k: string) => sum(list.filter((p) => p.method === k));
  const here = `/app/odemeler?ay=${ay}`;
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{MONTHS[mo - 1]} {y}</h1>
        <div className="btns">
          <Link className="btn ghost" aria-label="Önceki ay" href={`/app/odemeler?ay=${addMonths(from, -1).slice(0, 7)}`}>←</Link>
          <Link className="btn ghost" href="/app/odemeler">Bu ay</Link>
          <Link className="btn ghost" aria-label="Sonraki ay" href={`/app/odemeler?ay=${to.slice(0, 7)}`}>→</Link>
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Tahsil edilen</span><b>{tl(sum(list))}</b></div>
        <div className="kpi"><span>Bu ay vadesi gelen taksitler</span><b>{tl(sum(inst ?? []))}</b></div>
        <div className="kpi"><span>Nakit</span><b>{tl(by("Nakit"))}</b></div>
        <div className="kpi"><span>Kart</span><b>{tl(by("Kart"))}</b></div>
        <div className="kpi"><span>Havale</span><b>{tl(by("Havale"))}</b></div>
      </div>
      <details className="add">
        <summary className="btn">+ Ödeme al</summary>
        <div className="box">
          <form action={addPayment} className="grid">
            <input type="hidden" name="back" value={here} />
            <label>Kursiyer<select name="student_id" required>{(students ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required /></label>
            <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={t} /></label>
            <button>Kaydet</button>
          </form>
        </div>
      </details>
      <div className="grid2">
        <div className="box scroll">
          <h2>Ödemeler</h2>
          <table>
            <thead><tr><th>Tarih</th><th>Kursiyer</th><th>Yöntem</th><th>Tutar</th><th></th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>{fdate(p.date)}</td><td><Link href={`/app/kursiyerler/${p.student_id}`}>{st.get(p.student_id)?.name ?? "Kursiyer"}</Link></td><td>{p.method}</td><td><b>{tl(p.amount)}</b></td>
                  <td><form action={deletePayment}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={5} className="muted">Bu ay ödeme yok.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="box">
          <h2>Geciken taksitler · {tl(debts.reduce((a, d) => a + Number(d.overdue), 0))}</h2>
          <ul className="list">
            {debts.map((d) => {
              const s = st.get(d.student_id);
              return (
                <li key={d.student_id}>
                  <span><Link href={`/app/kursiyerler/${d.student_id}`}>{s?.name ?? "Kursiyer"}</Link> <span className="tag r">{tl(d.overdue)}</span></span>
                  <WaButton phone={s?.phone} text={msg.debt(school.name, s?.name ?? "", Number(d.overdue))} label="Hatırlat" />
                </li>
              );
            })}
            {!debts.length && <li className="muted">Geciken ödeme yok</li>}
          </ul>
        </div>
      </div>
    </>
  );
}
