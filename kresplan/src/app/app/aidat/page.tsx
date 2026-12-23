import Link from "next/link";
import { requireOffice, type Summary } from "@/lib/school";
import { addMonths, fdate, monthName, tl, today } from "@/lib/util";
import { addPayment, deletePayment, generateDues } from "../actions";
import Flash from "../Flash";
import { WaButton, msg } from "../parts";

export default async function Aidat({ searchParams }: { searchParams: Promise<{ m?: string; ay?: string }> }) {
  const sp = await searchParams;
  const t = today();
  const ay = /^20\d{2}-(0[1-9]|1[0-2])$/.test(sp.ay ?? "") ? sp.ay! : t.slice(0, 7);
  const from = ay + "-01", to = addMonths(from, 1);
  const { supabase, school } = await requireOffice();
  const [{ data: pays }, { data: kids }, { data: dues }, { data: fees }, { data: starts }] = await Promise.all([
    supabase.from("payments").select("*").gte("date", from).lt("date", to).order("date", { ascending: false }),
    supabase.from("child_summary").select("*").neq("status", "aday").order("name"),
    supabase.from("dues").select("child_id,kind,amount").eq("period", from),
    supabase.from("fee_plans").select("child_id,monthly_fee"),
    supabase.from("children").select("id,start_date").eq("status", "aktif"),
  ]);
  const K = (kids ?? []) as Summary[], P = pays ?? [], D = dues ?? [];
  const name = new Map(K.map((k) => [k.child_id, k.name]));
  const fee = new Map((fees ?? []).map((f) => [f.child_id, Number(f.monthly_fee)]));
  const has = new Set(D.filter((d) => d.kind === "aidat").map((d) => d.child_id));
  const now = (starts ?? []).filter((c) => c.start_date < to);
  const missing = now.filter((c) => !has.has(c.id) && (fee.get(c.id) ?? 0) > 0);
  const noFee = now.filter((c) => !has.has(c.id) && !(fee.get(c.id) ?? 0));
  const debts = K.filter((k) => Number(k.overdue) > 0).sort((a, b) => Number(b.overdue) - Number(a.overdue));
  const sum = (l: { amount: number }[]) => l.reduce((a, p) => a + Number(p.amount), 0);
  const here = `/app/aidat?ay=${ay}`;
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{monthName(from)}</h1>
        <div className="btns">
          <Link className="btn ghost" aria-label="Önceki ay" href={`/app/aidat?ay=${addMonths(from, -1).slice(0, 7)}`}>←</Link>
          <Link className="btn ghost" href="/app/aidat">Bu ay</Link>
          <Link className="btn ghost" aria-label="Sonraki ay" href={`/app/aidat?ay=${to.slice(0, 7)}`}>→</Link>
        </div>
      </div>
      {missing.length > 0 && (
        <form action={generateDues} className="note row">
          <input type="hidden" name="month" value={ay} />
          <span><b>{missing.length} çocuğun</b> {monthName(from)} aidatı henüz yazılmadı. Son ödeme günü: {fdate(from.slice(0, 8) + String(school.due_day).padStart(2, "0"))}.</span>
          <button>Aidatları oluştur</button>
        </form>
      )}
      {noFee.length > 0 && (
        <div className="note warn">Aylık ücreti girilmemiş: {noFee.slice(0, 8).map((c, i) => <span key={c.id}>{i > 0 && ", "}<Link href={`/app/cocuklar/${c.id}`}>{name.get(c.id)}</Link></span>)}{noFee.length > 8 && ` ve ${noFee.length - 8} çocuk daha`}</div>
      )}
      <div className="kpis">
        <div className="kpi"><span>Bu ay yazılan</span><b>{tl(sum(D))}</b><span>{has.size} aidat{D.length > has.size ? `, ${D.length - has.size} ek ücret` : ""}</span></div>
        <div className="kpi"><span>Bu ay tahsil edilen</span><b>{tl(sum(P))}</b></div>
        {(["Nakit", "Kart", "Havale"] as const).map((k) => <div className="kpi" key={k}><span>{k}</span><b>{tl(sum(P.filter((p) => p.method === k)))}</b></div>)}
      </div>
      <details className="add">
        <summary className="btn">+ Ödeme al</summary>
        <div className="box">
          <form action={addPayment} className="grid">
            <input type="hidden" name="back" value={here} />
            <label>Çocuk<select name="child_id" required>{K.map((c) => <option key={c.child_id} value={c.child_id}>{c.name}{Number(c.balance) > 0 ? ` (borç ${tl(c.balance)})` : ""}</option>)}</select></label>
            <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required /></label>
            <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={t} /></label>
            <button>Kaydet</button>
          </form>
        </div>
      </details>
      <div className="grid2">
        <div className="box">
          <h2>Geciken ödemeler · {tl(debts.reduce((a, d) => a + Number(d.overdue), 0))}</h2>
          <ul className="list">
            {debts.map((d) => (
              <li key={d.child_id}>
                <span><Link href={`/app/cocuklar/${d.child_id}`}>{d.name}</Link> <span className="tag r">{tl(d.overdue)}</span></span>
                <WaButton phone={d.guardian_phone} text={msg.debt(school.name, d.guardian_name, d.name, Number(d.overdue))} label="Hatırlat" />
              </li>
            ))}
            {!debts.length && <li className="muted">Geciken ödeme yok</li>}
          </ul>
        </div>
        <div className="box scroll">
          <h2>Alınan ödemeler</h2>
          <table>
            <thead><tr><th>Tarih</th><th>Çocuk</th><th>Yöntem</th><th>Tutar</th><th></th></tr></thead>
            <tbody>
              {P.map((p) => (
                <tr key={p.id}>
                  <td>{fdate(p.date)}</td><td><Link href={`/app/cocuklar/${p.child_id}`}>{name.get(p.child_id) ?? "Çocuk"}</Link></td><td>{p.method}</td><td><b>{tl(p.amount)}</b></td>
                  <td><form action={deletePayment}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></td>
                </tr>
              ))}
              {!P.length && <tr><td colSpan={5} className="muted">Bu ay ödeme yok.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
