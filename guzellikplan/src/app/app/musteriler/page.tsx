import Link from "next/link";
import { requireCenter } from "@/lib/center";
import { fdate, localDate, tl, today, at } from "@/lib/util";
import { addCustomer } from "../actions";
import Flash from "../Flash";

export default async function Musteriler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string }> }) {
  const { m, q } = await searchParams;
  const { supabase } = await requireCenter();
  let query = supabase.from("customers").select("*").order("name");
  if (q) query = query.or(`name.ilike.%${q.replace(/[%,()]/g, "")}%,phone.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const [{ data: clients }, { data: appts }, { data: pays }, { data: pkgs }] = await Promise.all([
    query,
    supabase.from("appointments").select("customer_id,starts_at,status,price").neq("status", "iptal").order("starts_at"),
    supabase.from("payments").select("customer_id,amount"),
    supabase.from("packages").select("customer_id,price"),
  ]);
  const now = at(today(), "00:00");
  const info = new Map<string, { last?: string; next?: string; bal: number; count: number }>();
  const get = (id: string) => info.get(id) ?? (info.set(id, { bal: 0, count: 0 }), info.get(id)!);
  (appts ?? []).forEach((a) => {
    const x = get(a.customer_id);
    if (a.status === "geldi") { x.last = a.starts_at; x.bal += Number(a.price); x.count++; }
    if (a.starts_at >= now && (a.status === "planli" || a.status === "talep") && !x.next) x.next = a.starts_at;
  });
  (pkgs ?? []).forEach((p) => { get(p.customer_id).bal += Number(p.price); });
  (pays ?? []).forEach((p) => { get(p.customer_id).bal -= Number(p.amount); });
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Müşteriler <span className="muted">({clients?.length ?? 0})</span></h1>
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
              <label>E-posta<input name="email" type="email" /></label>
              <label>Doğum tarihi<input name="birth_date" type="date" /></label>
              <label>İdari not<input name="note" placeholder="Ör. cumartesi öğleden sonra uygun" /></label>
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" required />
              <span>Müşteriyi aydınlattım; cilt ve uygulama bilgilerinin işlenmesi için açık rızasını aldım (KVKK m.6). <Link href="/yasal/musteri" target="_blank">Örnek metin</Link></span>
            </label>
            <button style={{ marginTop: 10 }}>Müşteriyi ekle</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Ad soyad</th><th>Telefon</th><th>Seans</th><th>Son seans</th><th>Sıradaki</th><th>Bakiye</th></tr></thead>
          <tbody>
            {(clients ?? []).map((c) => {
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
            {!clients?.length && <tr><td colSpan={6} className="muted">{q ? "Sonuç yok." : "Henüz müşteri yok. İlk müşterini ekle."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
