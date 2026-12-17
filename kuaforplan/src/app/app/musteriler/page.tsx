import Link from "next/link";
import { requireSalon } from "@/lib/salon";
import { fdate, localDate, tl, today, at } from "@/lib/util";
import { addCustomer } from "../actions";
import Flash from "../Flash";

export default async function Musteriler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string }> }) {
  const { m, q } = await searchParams;
  const { supabase } = await requireSalon();
  let query = supabase.from("customers").select("*").order("name");
  if (q) query = query.or(`name.ilike.%${q.replace(/[%,()]/g, "")}%,phone.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const [{ data: customers }, { data: appts }, { data: pays }] = await Promise.all([
    query,
    supabase.from("appointments").select("customer_id,starts_at,status,price").neq("status", "iptal").order("starts_at"),
    supabase.from("payments").select("customer_id,amount"),
  ]);
  const now = at(today(), "00:00");
  const info = new Map<string, { last?: string; next?: string; bal: number; count: number }>();
  const get = (id: string) => info.get(id) ?? (info.set(id, { bal: 0, count: 0 }), info.get(id)!);
  (appts ?? []).forEach((a) => {
    const x = get(a.customer_id);
    if (a.status === "geldi") { x.last = a.starts_at; x.bal += Number(a.price); x.count++; }
    if (a.starts_at >= now && (a.status === "planli" || a.status === "talep") && !x.next) x.next = a.starts_at;
  });
  (pays ?? []).forEach((p) => { get(p.customer_id).bal -= Number(p.amount); });
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Müşteriler <span className="muted">({customers?.length ?? 0})</span></h1>
        <form style={{ display: "flex", gap: 8 }}>
          <input name="q" defaultValue={q} placeholder="Ad veya telefon ara" style={{ width: 220 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <details className="add">
        <summary className="btn">+ Yeni müşteri</summary>
        <div className="box">
          <form action={addCustomer}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Ad soyad<input name="name" required /></label>
              <label>Telefon<input name="phone" type="tel" placeholder="05xx xxx xx xx" /></label>
              <label>Doğum günü (isteğe bağlı)<input name="birth_date" type="date" /></label>
              <label>Tercih / renk formülü notu<input name="note" placeholder="Ör. 7.1 + %6 oksidan, kısa kesim" /></label>
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" required />
              <span>Müşteriyi bilgilendirdim; randevu hatırlatması için telefonla iletişime izin verdi. <Link href="/yasal/musteri" target="_blank">Örnek metin</Link></span>
            </label>
            <button style={{ marginTop: 10 }}>Müşteriyi ekle</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Ad soyad</th><th>Telefon</th><th>Ziyaret</th><th>Son gelişi</th><th>Sıradaki</th><th>Bakiye</th></tr></thead>
          <tbody>
            {(customers ?? []).map((c) => {
              const x = info.get(c.id);
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/musteriler/${c.id}`}>{c.name}</Link>{c.source === "online" && <span className="tag" style={{ marginLeft: 6 }}>online</span>}</td>
                  <td>{c.phone}</td>
                  <td>{x?.count ?? 0}</td>
                  <td>{x?.last ? fdate(localDate(x.last)) : "–"}</td>
                  <td>{x?.next ? fdate(localDate(x.next)) : "–"}</td>
                  <td>{x && x.bal > 0 ? <span className="tag r">{tl(x.bal)} borç</span> : x && x.bal < 0 ? <span className="tag g">{tl(-x.bal)} avans</span> : "–"}</td>
                </tr>
              );
            })}
            {!customers?.length && <tr><td colSpan={6} className="muted">{q ? "Sonuç yok." : "Henüz müşteri yok. İlk müşterini ekle."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
