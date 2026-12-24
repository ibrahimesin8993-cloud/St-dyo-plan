import Link from "next/link";
import { requireVenue } from "@/lib/venue";
import { fdate, localDate, tl } from "@/lib/util";
import { addCustomer } from "../actions";
import Flash from "../Flash";

export default async function Musteriler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string }> }) {
  const { m, q } = await searchParams;
  const { supabase } = await requireVenue();
  let query = supabase.from("customers").select("*").order("name");
  const qq = (q ?? "").replace(/[%,()*]/g, "");
  if (qq) query = query.or(`name.ilike.%${qq}%,phone.ilike.%${qq}%,team.ilike.%${qq}%`);
  const [{ data: customers }, { data: books }, { data: bals }, { data: subs }] = await Promise.all([
    query,
    supabase.from("bookings").select("customer_id,starts_at,status").neq("status", "iptal").order("starts_at"),
    supabase.from("customer_balance").select("customer_id,balance"),
    supabase.from("subscriptions").select("customer_id").eq("active", true),
  ]);
  const now = new Date().toISOString();
  const info = new Map<string, { last?: string; next?: string; count: number; noshow: number }>();
  const get = (id: string) => info.get(id) ?? (info.set(id, { count: 0, noshow: 0 }), info.get(id)!);
  (books ?? []).forEach((b) => {
    const x = get(b.customer_id);
    if (b.status === "geldi") { x.last = b.starts_at; x.count++; }
    if (b.status === "gelmedi") x.noshow++;
    if (b.starts_at >= now && (b.status === "planli" || b.status === "talep") && !x.next) x.next = b.starts_at;
  });
  const bal = new Map((bals ?? []).map((b) => [b.customer_id, Number(b.balance)]));
  const subbed = new Set((subs ?? []).map((s) => s.customer_id));
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Müşteriler <span className="muted">({customers?.length ?? 0})</span></h1>
        <form style={{ display: "flex", gap: 8 }}>
          <input name="q" defaultValue={q} placeholder="Ad, takım veya telefon ara" style={{ width: 240 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <details className="add">
        <summary className="btn">+ Yeni müşteri</summary>
        <div className="box">
          <form action={addCustomer}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Ad soyad<input name="name" required placeholder="Takım kaptanı" /></label>
              <label>Telefon<input name="phone" type="tel" placeholder="05xx xxx xx xx" /></label>
              <label>Takım adı<input name="team" placeholder="İsteğe bağlı" /></label>
              <label>E-posta<input name="email" type="email" /></label>
              <label>Not<input name="note" placeholder="Ör. hafta içi akşam oynar" /></label>
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" />
              <span>Müşteriyi aydınlattım; WhatsApp ile hatırlatma almayı kabul etti. <Link href="/yasal/musteri" target="_blank">Aydınlatma metni</Link></span>
            </label>
            <button style={{ marginTop: 10 }}>Müşteriyi ekle</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Ad / takım</th><th>Telefon</th><th>Maç</th><th>Gelmedi</th><th>Son maç</th><th>Sıradaki</th><th>Bakiye</th></tr></thead>
          <tbody>
            {(customers ?? []).map((c) => {
              const x = info.get(c.id);
              const b = bal.get(c.id) ?? 0;
              return (
                <tr key={c.id}>
                  <td>
                    <Link href={`/app/musteriler/${c.id}`}>{c.name}</Link>{c.team && <span className="muted"> · {c.team}</span>}
                    {subbed.has(c.id) && <span className="tag g" style={{ marginLeft: 6 }}>abonman</span>}
                    {c.source === "online" && <span className="tag" style={{ marginLeft: 6 }}>online</span>}
                  </td>
                  <td>{c.phone}</td>
                  <td>{x?.count ?? 0}</td>
                  <td>{x?.noshow ? <span className="tag r">{x.noshow}</span> : 0}</td>
                  <td>{x?.last ? fdate(localDate(x.last)) : "–"}</td>
                  <td>{x?.next ? fdate(localDate(x.next)) : "–"}</td>
                  <td>{b > 0 ? <span className="tag r">{tl(b)} borç</span> : b < 0 ? <span className="tag g">{tl(-b)} avans</span> : "–"}</td>
                </tr>
              );
            })}
            {!customers?.length && <tr><td colSpan={7} className="muted">{q ? "Sonuç yok." : "Henüz müşteri yok. İlk müşterini ekle ya da online rezervasyon bağlantını paylaş."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
