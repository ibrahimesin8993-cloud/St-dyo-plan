import Link from "next/link";
import { requireSalon, type Staff } from "@/lib/salon";
import { SHORT_DAYS, at, tl, today } from "@/lib/util";
import { addStaff, updateStaff } from "../actions";
import Flash from "../Flash";

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

function Days({ value }: { value: number[] }) {
  return (
    <div className="chips" style={{ margin: 0 }}>
      {SHORT_DAYS.map((d, i) => (
        <label key={d} className="check" style={{ margin: 0 }}><input type="checkbox" name="days" value={i} defaultChecked={value.includes(i)} /><span>{d}</span></label>
      ))}
    </div>
  );
}

export default async function Personel({ searchParams }: { searchParams: Promise<{ m?: string; ay?: string }> }) {
  const sp = await searchParams;
  const ay = /^\d{4}-\d{2}$/.test(sp.ay ?? "") ? sp.ay! : today().slice(0, 7);
  const [y, mo] = ay.split("-").map(Number);
  const next = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
  const prev = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`;
  const { supabase, salon, owner } = await requireSalon();
  const [{ data: rows }, { data: done }] = await Promise.all([
    supabase.from("staff").select("*").order("active", { ascending: false }).order("created_at"),
    owner
      ? supabase.from("appointments").select("staff_id,price,reward").eq("status", "geldi").gte("starts_at", at(ay + "-01", "00:00")).lt("starts_at", at(next + "-01", "00:00"))
      : Promise.resolve({ data: [] as { staff_id: string; price: number; reward: boolean }[] }),
  ]);
  const staff = (rows ?? []) as Staff[];
  const rep = staff.map((p) => {
    const mine = (done ?? []).filter((a) => a.staff_id === p.id);
    const revenue = mine.reduce((s, a) => s + Number(a.price), 0);
    return { p, jobs: mine.length, gifts: mine.filter((a) => a.reward).length, revenue, prim: (revenue * Number(p.commission)) / 100 };
  }).filter((r) => r.p.active || r.jobs);
  return (
    <>
      <Flash m={sp.m} />
      {owner && (
        <>
          <div className="row">
            <h1 style={{ fontSize: 26 }}>Prim raporu · {MONTHS[mo - 1]} {y}</h1>
            <div className="btns">
              <Link className="btn ghost" href={`/app/personel?ay=${prev}`}>←</Link>
              <Link className="btn ghost" href="/app/personel">Bu ay</Link>
              <Link className="btn ghost" href={`/app/personel?ay=${next}`}>→</Link>
            </div>
          </div>
          <p className="muted" style={{ marginTop: -6 }}>&quot;Geldi&quot; olarak işaretlenen randevuların ücretinden, personelin prim yüzdesiyle hesaplanır. Sadakat hediyeleri ücretsiz olduğu için prime girmez.</p>
          <div className="box scroll">
            <table>
              <thead><tr><th>Personel</th><th>İş sayısı</th><th>Ciro</th><th>Prim oranı</th><th>Prim</th></tr></thead>
              <tbody>
                {rep.map((r) => (
                  <tr key={r.p.id}>
                    <td>{r.p.name}</td><td>{r.jobs}{r.gifts ? <span className="muted"> ({r.gifts} hediye)</span> : null}</td><td>{tl(r.revenue)}</td>
                    <td>%{Number(r.p.commission).toLocaleString("tr-TR")}</td><td><b>{tl(r.prim)}</b></td>
                  </tr>
                ))}
                <tr><td><b>Toplam</b></td><td>{rep.reduce((s, r) => s + r.jobs, 0)}</td><td>{tl(rep.reduce((s, r) => s + r.revenue, 0))}</td><td></td><td><b>{tl(rep.reduce((s, r) => s + r.prim, 0))}</b></td></tr>
              </tbody>
            </table>
          </div>
        </>
      )}
      <h1 style={{ fontSize: 26, margin: "8px 0 12px" }}>Personel</h1>
      {owner && (
        <details className="add">
          <summary className="btn">+ Personel ekle</summary>
          <div className="box">
            <form action={addStaff}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
                <label>Ad<input name="name" required placeholder="Mehmet Usta" /></label>
                <label>Telefon<input name="phone" type="tel" /></label>
                <label>Prim oranı (%)<input name="commission" type="number" min={0} max={100} step="0.5" defaultValue={0} /></label>
              </div>
              <p className="muted" style={{ margin: "4px 0" }}>Çalıştığı günler</p>
              <Days value={salon.work_days} />
              <button style={{ marginTop: 10 }}>Ekle</button>
            </form>
          </div>
        </details>
      )}
      {staff.map((p) => (
        <div key={p.id} className="box" style={{ opacity: p.active ? 1 : 0.6 }}>
          <form action={updateStaff}>
            <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
              <input type="hidden" name="id" value={p.id} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
                <label>Ad<input name="name" defaultValue={p.name} required /></label>
                <label>Telefon<input name="phone" type="tel" defaultValue={p.phone ?? ""} /></label>
                {owner && <label>Prim oranı (%)<input name="commission" type="number" min={0} max={100} step="0.5" defaultValue={Number(p.commission)} /></label>}
              </div>
              <Days value={p.work_days} />
              <div className="btns" style={{ alignItems: "center", marginTop: 8 }}>
                <label className="check" style={{ margin: 0 }}><input type="checkbox" name="online" defaultChecked={p.online} /><span>Online randevuda görünsün</span></label>
                <label className="check" style={{ margin: 0 }}><input type="checkbox" name="active" defaultChecked={p.active} /><span>Çalışıyor</span></label>
                {owner && <button className="ghost">Kaydet</button>}
              </div>
            </fieldset>
          </form>
        </div>
      ))}
    </>
  );
}
