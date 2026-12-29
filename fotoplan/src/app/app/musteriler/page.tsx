import Link from "next/link";
import { requireStudio, type Stats } from "@/lib/studio";
import { localDate, tl, ydate } from "@/lib/util";
import { addCustomer } from "../actions";
import Flash from "../Flash";

export default async function Musteriler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; f?: string }> }) {
  const { m, q, f } = await searchParams;
  const { supabase } = await requireStudio();
  let query = supabase.from("customers").select("*").order("name");
  const qq = (q ?? "").replace(/[%,()*"\\]/g, "").trim(), digits = qq.replace(/\D/g, "").replace(/^(90|0)/, "");
  if (qq) query = query.or([`name.ilike.%${qq}%`, `partner.ilike.%${qq}%`, ...(digits.length >= 3 ? [`phone_key.ilike.%${digits}%`] : [])].join(","));
  const [{ data: cs }, { data: st }] = await Promise.all([query, supabase.from("customer_stats").select("*")]);
  const stats = new Map(((st ?? []) as Stats[]).map((x) => [x.customer_id, x]));
  const list = (cs ?? []).filter((c) => { const x = stats.get(c.id); return f === "teslim" ? Number(x?.open_deliveries) > 0 : f === "borc" ? Number(x?.balance) > 0 : true; });
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 28 }}>Müşteriler <span className="muted" style={{ fontSize: 16 }}>{list.length}</span></h1>
        <form style={{ display: "flex", gap: 8 }}><input name="q" defaultValue={q} placeholder="Ad ya da telefon ara" style={{ width: 240 }} /><button className="ghost">Ara</button></form>
      </div>
      <div className="chips">{[["", "Hepsi"], ["teslim", "Teslim bekleyen"], ["borc", "Borcu olanlar"]].map(([k, l]) => <Link key={k} className={(f ?? "") === k ? "on" : ""} href={k ? `/app/musteriler?f=${k}` : "/app/musteriler"}>{l}</Link>)}</div>
      <details className="add">
        <summary className="btn">+ Yeni müşteri</summary>
        <div className="box">
          <form action={addCustomer}>
            <div className="fields">
              <label>Ad soyad<input name="name" required minLength={2} maxLength={100} /></label>
              <label>Telefon<input name="phone" type="tel" maxLength={30} placeholder="05xx xxx xx xx" /></label>
              <label>Eşi / nişanlısı<input name="partner" maxLength={100} placeholder="İsteğe bağlı" /></label>
              <label>E-posta<input name="email" type="email" maxLength={200} /></label>
              <label>Not<input name="note" maxLength={500} placeholder="Ör. sade kareler seviyor" /></label>
            </div>
            <label className="check"><input type="checkbox" name="consent" /><span>Müşteriyi aydınlattım; WhatsApp ile yazılmasını kabul etti. <Link href="/yasal/musteri" target="_blank">Aydınlatma metni</Link></span></label>
            <button>Müşteriyi ekle</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Ad</th><th>Telefon</th><th>Çekim</th><th>Son çekim</th><th>Sıradaki</th><th>Bakiye</th></tr></thead>
          <tbody>
            {list.map((c) => {
              const x = stats.get(c.id), b = Number(x?.balance ?? 0);
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/musteriler/${c.id}`}>{c.name}</Link>{c.partner && ` ve ${c.partner}`} {Number(x?.open_deliveries) > 0 && <span className="tag w">teslim bekliyor</span>} {c.source === "online" && <span className="tag">internetten</span>}</td>
                  <td>{c.phone}</td><td>{x?.shoots ?? 0}</td>
                  <td>{x?.last_shoot ? ydate(localDate(x.last_shoot)) : "–"}</td><td>{x?.next_shoot ? ydate(localDate(x.next_shoot)) : "–"}</td>
                  <td>{b > 0 ? <span className="tag r">{tl(b)} borç</span> : b < 0 ? <span className="tag g">{tl(-b)} avans</span> : "–"}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={6} className="muted">{q || f ? "Sonuç yok." : "Henüz müşteri yok. Çekim girince kendiliğinden eklenir."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
