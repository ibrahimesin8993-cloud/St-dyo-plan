import Link from "next/link";
import { requireClinic } from "@/lib/clinic";
import { fdate, localDate, tl, today, at } from "@/lib/util";
import { addClient } from "../actions";
import Flash from "../Flash";

export default async function Danisanlar({ searchParams }: { searchParams: Promise<{ m?: string; q?: string }> }) {
  const { m, q } = await searchParams;
  const { supabase } = await requireClinic();
  let query = supabase.from("clients").select("*").order("name");
  if (q) query = query.or(`name.ilike.%${q.replace(/[%,()]/g, "")}%,phone.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const [{ data: clients }, { data: appts }, { data: pays }] = await Promise.all([
    query,
    supabase.from("appointments").select("client_id,starts_at,status,price").neq("status", "iptal").order("starts_at"),
    supabase.from("payments").select("client_id,amount"),
  ]);
  const now = at(today(), "00:00");
  const info = new Map<string, { last?: string; next?: string; bal: number; count: number }>();
  const get = (id: string) => info.get(id) ?? (info.set(id, { bal: 0, count: 0 }), info.get(id)!);
  (appts ?? []).forEach((a) => {
    const x = get(a.client_id);
    if (a.status === "geldi") { x.last = a.starts_at; x.bal += Number(a.price); x.count++; }
    if (a.starts_at >= now && (a.status === "planli" || a.status === "talep") && !x.next) x.next = a.starts_at;
  });
  (pays ?? []).forEach((p) => { get(p.client_id).bal -= Number(p.amount); });
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Danışanlar <span className="muted">({clients?.length ?? 0})</span></h1>
        <form style={{ display: "flex", gap: 8 }}>
          <input name="q" defaultValue={q} placeholder="Ad veya telefon ara" style={{ width: 220 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <details className="add">
        <summary className="btn">+ Yeni danışan</summary>
        <div className="box">
          <form action={addClient}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Ad soyad<input name="name" required /></label>
              <label>Telefon<input name="phone" type="tel" placeholder="05xx xxx xx xx" /></label>
              <label>E-posta<input name="email" type="email" /></label>
              <label>Doğum tarihi<input name="birth_date" type="date" /></label>
              <label>İdari not<input name="note" placeholder="Ör. hafta içi akşam uygun" /></label>
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" required />
              <span>Danışanı aydınlattım ve sağlık verilerinin işlenmesi için açık rızasını aldım (KVKK m.6). <Link href="/yasal/danisan" target="_blank">Örnek metin</Link></span>
            </label>
            <button style={{ marginTop: 10 }}>Danışanı ekle</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Ad soyad</th><th>Telefon</th><th>Görüşme</th><th>Son görüşme</th><th>Sıradaki</th><th>Bakiye</th></tr></thead>
          <tbody>
            {(clients ?? []).map((c) => {
              const x = info.get(c.id);
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/danisanlar/${c.id}`}>{c.name}</Link>{c.source === "online" && <span className="tag" style={{ marginLeft: 6 }}>online</span>}</td>
                  <td>{c.phone}</td>
                  <td>{x?.count ?? 0}</td>
                  <td>{x?.last ? fdate(localDate(x.last)) : "–"}</td>
                  <td>{x?.next ? fdate(localDate(x.next)) : "–"}</td>
                  <td>{x && x.bal > 0 ? <span className="tag r">{tl(x.bal)} borç</span> : x && x.bal < 0 ? <span className="tag g">{tl(-x.bal)} avans</span> : "–"}</td>
                </tr>
              );
            })}
            {!clients?.length && <tr><td colSpan={6} className="muted">{q ? "Sonuç yok." : "Henüz danışan yok. İlk danışanını ekle."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
