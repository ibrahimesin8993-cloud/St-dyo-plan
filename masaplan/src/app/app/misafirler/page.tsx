import Link from "next/link";
import { requireRestaurant, type Stats } from "@/lib/rest";
import { fdate, localDate, tl } from "@/lib/util";
import { addCustomer } from "../actions";
import Flash from "../Flash";

export default async function Misafirler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; f?: string }> }) {
  const { m, q, f } = await searchParams;
  const { supabase, rest } = await requireRestaurant();
  let query = supabase.from("customers").select("*").order("name");
  const qq = (q ?? "").replace(/[%,()*"\\]/g, "").trim(), digits = qq.replace(/\D/g, "").replace(/^(90|0)/, "");
  if (qq) query = query.or([`name.ilike.%${qq}%`, `company.ilike.%${qq}%`, ...(digits.length >= 3 ? [`phone_key.ilike.%${digits}%`] : [])].join(","));
  const [{ data: cs }, { data: st }] = await Promise.all([query, supabase.from("customer_stats").select("*")]);
  const stats = new Map(((st ?? []) as Stats[]).map((x) => [x.customer_id, x]));
  const list = (cs ?? []).filter((c) => { const x = stats.get(c.id); return f === "sik" ? (x?.visits ?? 0) >= 5 : f === "cari" ? Number(x?.balance) !== 0 : true; });
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 28 }}>Misafirler <span className="muted" style={{ fontSize: 16 }}>{list.length}</span></h1>
        <form style={{ display: "flex", gap: 8 }}><input name="q" defaultValue={q} placeholder="Ad, firma veya telefon ara" style={{ width: 240 }} /><button className="ghost">Ara</button></form>
      </div>
      <div className="chips">{[["", "Hepsi"], ["sik", "Sık gelenler (5+)"], ["cari", "Carisi olanlar"]].map(([k, l]) => <Link key={k} className={(f ?? "") === k ? "on" : ""} href={k ? `/app/misafirler?f=${k}` : "/app/misafirler"}>{l}</Link>)}</div>
      <details className="add">
        <summary className="btn">+ Yeni misafir</summary>
        <div className="box">
          <form action={addCustomer}>
            <div className="fields">
              <label>Ad soyad<input name="name" required minLength={2} maxLength={100} /></label>
              <label>Telefon<input name="phone" type="tel" maxLength={30} placeholder="05xx xxx xx xx" /></label>
              <label>Firma<input name="company" maxLength={100} placeholder="İsteğe bağlı" /></label>
              <label>E-posta<input name="email" type="email" maxLength={200} /></label>
              <label>Not<input name="note" maxLength={500} placeholder="Ör. teras sever, köşe masa ister" /></label>
            </div>
            <label className="check"><input type="checkbox" name="consent" /><span>Misafiri aydınlattım; WhatsApp ile teyit mesajı almayı kabul etti. <Link href="/yasal/misafir" target="_blank">Aydınlatma metni</Link></span></label>
            <button>Misafiri ekle</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Ad</th><th>Telefon</th><th>Geldi</th><th>Gelmedi</th><th>Son geliş</th><th>Sıradaki</th><th>Cari</th></tr></thead>
          <tbody>
            {list.map((c) => {
              const x = stats.get(c.id), b = Number(x?.balance ?? 0);
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/misafirler/${c.id}`}>{c.name}</Link>{c.company && <span className="muted"> · {c.company}</span>} {c.source === "online" && <span className="tag">internetten</span>}</td>
                  <td>{c.phone}</td><td>{x?.visits ?? 0}</td>
                  <td>{x?.noshows ? <span className={`tag ${x.noshows_year >= rest.noshow_limit ? "r" : ""}`}>{x.noshows}</span> : 0}</td>
                  <td>{x?.last_visit ? fdate(x.last_visit) : "–"}</td><td>{x?.next_at ? fdate(localDate(x.next_at)) : "–"}</td>
                  <td>{b > 0 ? <span className="tag r">{tl(b)} borç</span> : b < 0 ? <span className="tag g">{tl(-b)} avans</span> : "–"}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={7} className="muted">{q || f ? "Sonuç yok." : "Henüz misafir yok. Rezervasyon girince kendiliğinden eklenir."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
