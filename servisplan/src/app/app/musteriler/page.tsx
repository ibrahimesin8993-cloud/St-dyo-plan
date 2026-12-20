import Link from "next/link";
import { requireShop } from "@/lib/shop";
import { fdate, localDate, tl } from "@/lib/util";
import { addClient } from "../actions";
import Flash from "../Flash";
import { Plate } from "../parts";

export default async function Musteriler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string }> }) {
  const { m, q } = await searchParams;
  const { supabase } = await requireShop();
  let query = supabase.from("clients").select("*").order("name");
  const safe = (q ?? "").replace(/[%,()]/g, "");
  if (safe) query = query.or(`name.ilike.%${safe}%,phone.ilike.%${safe}%`);
  const [{ data: clients }, { data: vehicles }, { data: orders }, { data: pays }] = await Promise.all([
    query,
    supabase.from("vehicles").select("id,client_id,plate"),
    supabase.from("work_order_totals").select("client_id,status,total,opened_at").neq("status", "iptal").order("opened_at"),
    supabase.from("payments").select("client_id,amount"),
  ]);
  const cars = new Map<string, { id: string; plate: string }[]>();
  (vehicles ?? []).forEach((v) => cars.set(v.client_id, [...(cars.get(v.client_id) ?? []), v]));
  const info = new Map<string, { last?: string; bal: number; count: number }>();
  const get = (id: string) => info.get(id) ?? (info.set(id, { bal: 0, count: 0 }), info.get(id)!);
  (orders ?? []).forEach((o) => {
    const x = get(o.client_id);
    x.last = o.opened_at;
    if (o.status === "teslim") { x.bal += Number(o.total); x.count++; }
  });
  (pays ?? []).forEach((p) => { get(p.client_id).bal -= Number(p.amount); });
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
          <form action={addClient}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Ad soyad / unvan<input name="name" required /></label>
              <label>Telefon<input name="phone" type="tel" placeholder="05xx xxx xx xx" /></label>
              <label>E-posta<input name="email" type="email" /></label>
              <label>VKN / TCKN (fatura için)<input name="tax_no" inputMode="numeric" maxLength={11} /></label>
              <label>Not<input name="note" placeholder="Ör. filo müşterisi, ay sonu öder" /></label>
              <label className="check" style={{ alignSelf: "center" }}><input type="checkbox" name="company" /><span>Şirket / filo</span></label>
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" required />
              <span>Müşteriyi KVKK kapsamında aydınlattım; randevu ve bakım hatırlatmaları için iletişim iznini aldım. <Link href="/yasal/musteri" target="_blank">Örnek metin</Link></span>
            </label>
            <button style={{ marginTop: 10 }}>Müşteriyi ekle</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Ad soyad / unvan</th><th>Telefon</th><th>Araçlar</th><th>Servis</th><th>Son gelişi</th><th>Bakiye</th></tr></thead>
          <tbody>
            {(clients ?? []).map((c) => {
              const x = info.get(c.id);
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/musteriler/${c.id}`}>{c.name}</Link>
                    {c.company && <span className="tag" style={{ marginLeft: 6 }}>şirket</span>}
                    {c.source === "online" && <span className="tag" style={{ marginLeft: 6 }}>online</span>}</td>
                  <td>{c.phone}</td>
                  <td><span className="btns">{(cars.get(c.id) ?? []).map((v) => <Plate key={v.id} p={v.plate} id={v.id} />)}</span></td>
                  <td>{x?.count ?? 0}</td>
                  <td>{x?.last ? fdate(localDate(x.last)) : "–"}</td>
                  <td>{x && x.bal > 0.5 ? <span className="tag r">{tl(x.bal)} borç</span> : x && x.bal < -0.5 ? <span className="tag g">{tl(-x.bal)} avans</span> : "–"}</td>
                </tr>
              );
            })}
            {!clients?.length && <tr><td colSpan={6} className="muted">{q ? "Sonuç yok." : "Henüz müşteri yok. İlk müşterini ekle ya da araç kabulde iş emri açarken oluştur."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
