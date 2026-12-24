import Link from "next/link";
import { requireClinic, SPECIES_ICON } from "@/lib/clinic";
import { fdate, localDate, tl, today, at } from "@/lib/util";
import { addClient } from "../actions";
import Flash from "../Flash";
import PetFields from "../PetFields";

export default async function Sahipler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string }> }) {
  const { m, q } = await searchParams;
  const { supabase } = await requireClinic();
  const term = (q ?? "").replace(/[%,()*]/g, "").trim();
  let query = supabase.from("clients").select("*").order("name");
  let petHits: string[] = [];
  if (term) {
    // Sahip adı, telefon, hayvan adı veya mikroçip ile arama
    const { data: hp } = await supabase.from("pets").select("client_id").or(`name.ilike.%${term}%,microchip.ilike.%${term}%`);
    petHits = [...new Set((hp ?? []).map((x) => x.client_id))];
    query = query.or([`name.ilike.%${term}%`, `phone.ilike.%${term}%`, ...(petHits.length ? [`id.in.(${petHits.join(",")})`] : [])].join(","));
  }
  const [{ data: clients }, { data: pets }, { data: appts }, { data: pays }] = await Promise.all([
    query,
    supabase.from("pets").select("id,client_id,name,species,deceased").order("name"),
    supabase.from("appointments").select("client_id,starts_at,status,price").neq("status", "iptal").order("starts_at"),
    supabase.from("payments").select("client_id,amount"),
  ]);
  const now = new Date(at(today(), "00:00")).getTime();
  const info = new Map<string, { last?: string; next?: string; bal: number }>();
  const get = (id: string) => info.get(id) ?? (info.set(id, { bal: 0 }), info.get(id)!);
  (appts ?? []).forEach((a) => {
    const x = get(a.client_id);
    if (a.status === "geldi") { x.last = a.starts_at; x.bal += Number(a.price); }
    if (new Date(a.starts_at).getTime() >= now && (a.status === "planli" || a.status === "talep") && !x.next) x.next = a.starts_at;
  });
  (pays ?? []).forEach((p) => { get(p.client_id).bal -= Number(p.amount); });
  const byOwner = new Map<string, { id: string; name: string; species: string; deceased: boolean }[]>();
  (pets ?? []).forEach((p) => byOwner.set(p.client_id, [...(byOwner.get(p.client_id) ?? []), p]));
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Hasta sahipleri <span className="muted">({clients?.length ?? 0} sahip · {pets?.length ?? 0} hayvan)</span></h1>
        <form style={{ display: "flex", gap: 8 }}>
          <input name="q" defaultValue={q} placeholder="Sahip, telefon, hayvan adı, çip" style={{ width: 260 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <details className="add">
        <summary className="btn">+ Yeni kayıt</summary>
        <div className="box">
          <form action={addClient}>
            <h3 style={{ marginBottom: 8 }}>Hayvan sahibi</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Ad soyad<input name="name" required /></label>
              <label>Telefon<input name="phone" type="tel" placeholder="05xx xxx xx xx" /></label>
              <label>E-posta<input name="email" type="email" /></label>
              <label>Adres<input name="address" /></label>
            </div>
            <h3 style={{ margin: "6px 0 8px" }}>Hayvanı <span className="muted">(isteğe bağlı, sonra da ekleyebilirsin)</span></h3>
            <PetFields required={false} />
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" required />
              <span>Hayvan sahibini KVKK kapsamında aydınlattım; randevu ve aşı hatırlatmaları için telefonla / WhatsApp&apos;tan iletişim iznini aldım. <Link href="/yasal/sahip" target="_blank">Örnek metin</Link></span>
            </label>
            <button style={{ marginTop: 10 }}>Kaydet</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Sahip</th><th>Telefon</th><th>Hayvanlar</th><th>Son ziyaret</th><th>Sıradaki</th><th>Bakiye</th></tr></thead>
          <tbody>
            {(clients ?? []).map((c) => {
              const x = info.get(c.id);
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/sahipler/${c.id}`}>{c.name}</Link>{c.source === "online" && <span className="tag" style={{ marginLeft: 6 }}>online</span>}</td>
                  <td>{c.phone}</td>
                  <td>
                    {(byOwner.get(c.id) ?? []).map((p) => (
                      <Link key={p.id} href={`/app/hayvanlar/${p.id}`} className="pet" style={p.deceased ? { opacity: 0.5 } : undefined}>{SPECIES_ICON[p.species]} {p.name}</Link>
                    ))}
                  </td>
                  <td>{x?.last ? fdate(localDate(x.last)) : "–"}</td>
                  <td>{x?.next ? fdate(localDate(x.next)) : "–"}</td>
                  <td>{x && x.bal > 0 ? <span className="tag r">{tl(x.bal)} borç</span> : x && x.bal < 0 ? <span className="tag g">{tl(-x.bal)} avans</span> : "–"}</td>
                </tr>
              );
            })}
            {!clients?.length && <tr><td colSpan={6} className="muted">{q ? "Sonuç yok." : "Henüz kayıt yok. İlk hayvan sahibini ve hayvanını ekle."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
