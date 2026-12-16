import Link from "next/link";
import { requireStudio } from "@/lib/studio";
import { fdate, tl, today } from "@/lib/util";
import { addPayment, deletePayment } from "../actions";
import Flash from "../Flash";

export default async function Odemeler({ searchParams }: { searchParams: Promise<{ ay?: string; m?: string }> }) {
  const sp = await searchParams;
  const ay = /^\d{4}-\d{2}$/.test(sp.ay || "") ? sp.ay! : today().slice(0, 7);
  const [y, mo] = ay.split("-").map(Number);
  const end = mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, "0")}-01`;
  const { supabase } = await requireStudio();
  const [{ data: pays }, { data: members }, { data: ms }] = await Promise.all([
    supabase.from("payments").select("*").gte("date", ay + "-01").lt("date", end).order("date", { ascending: false }),
    supabase.from("members").select("id,name").order("name"),
    supabase.from("memberships").select("id,name"),
  ]);
  const name = new Map((members ?? []).map((x) => [x.id, x.name]));
  const pkg = new Map((ms ?? []).map((x) => [x.id, x.name]));
  const list = pays ?? [];
  const total = list.reduce((a, p) => a + Number(p.amount), 0);
  const by: Record<string, number> = {};
  list.forEach((p) => (by[p.method] = (by[p.method] || 0) + Number(p.amount)));
  const here = `/app/odemeler?ay=${ay}`;
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <form style={{ display: "flex", gap: 8, alignItems: "end" }}>
          <label style={{ margin: 0 }}>Ay<input type="month" name="ay" defaultValue={ay} /></label>
          <button className="ghost">Göster</button>
        </form>
      </div>
      <details className="add">
        <summary className="btn">+ Ödeme al</summary>
        <div className="box">
          <form action={addPayment} className="grid">
            <input type="hidden" name="back" value={here} />
            <label>Üye<select name="member_id" required>{(members ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label>Tutar (₺)<input type="number" name="amount" min={1} required /></label>
            <label>Yöntem<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            <button>Kaydet</button>
          </form>
          <p className="muted">Pakete bağlı ödeme için üyenin sayfasından ödeme al.</p>
        </div>
      </details>
      <div className="kpis">
        <div className="kpi"><span>Toplam</span><b>{tl(total)}</b></div>
        {Object.entries(by).map(([k, v]) => <div className="kpi" key={k}><span>{k}</span><b>{tl(v)}</b></div>)}
      </div>
      <div className="box scroll">
        <table>
          <thead><tr><th>Tarih</th><th>Üye</th><th>Paket</th><th>Yöntem</th><th>Tutar</th><th></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td>{fdate(p.date)}</td>
                <td><Link href={`/app/uyeler/${p.member_id}`}>{name.get(p.member_id)}</Link></td>
                <td>{p.membership_id ? pkg.get(p.membership_id) : ""}</td>
                <td>{p.method}</td>
                <td><b>{tl(p.amount)}</b></td>
                <td><form action={deletePayment}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">Sil</button></form></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted">Bu ay ödeme yok.</p>}
      </div>
    </>
  );
}
