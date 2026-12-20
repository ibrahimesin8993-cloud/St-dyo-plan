import Link from "next/link";
import { redirect } from "next/navigation";
import { requireShop } from "@/lib/shop";
import { FUELS, fdate, km, localDate, normPlate } from "@/lib/util";
import { addVehicle } from "../actions";
import Flash from "../Flash";
import { Plate } from "../parts";

export default async function Araclar({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; c?: string }> }) {
  const { m, q, c } = await searchParams;
  const { supabase } = await requireShop();
  const plate = normPlate(q);
  let query = supabase.from("vehicles").select("*").order("plate").limit(500);
  if (plate) query = query.ilike("plate", `%${plate}%`);
  const [{ data: vehicles }, { data: clients }, { data: orders }] = await Promise.all([
    query,
    supabase.from("clients").select("id,name").order("name"),
    supabase.from("work_orders").select("vehicle_id,opened_at,status").neq("status", "iptal").order("opened_at"),
  ]);
  const nm = new Map((clients ?? []).map((x) => [x.id, x.name]));
  const last = new Map<string, string>();
  (orders ?? []).forEach((o) => last.set(o.vehicle_id, o.opened_at));
  if (plate && vehicles?.length === 1 && vehicles[0].plate === plate) {
    // tam eşleşmede doğrudan araç kartına git
    redirect(`/app/araclar/${vehicles[0].id}`);
  }
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Araçlar <span className="muted">({vehicles?.length ?? 0})</span></h1>
        <form style={{ display: "flex", gap: 8 }}>
          <input name="q" defaultValue={q} placeholder="Plaka ara" style={{ width: 200 }} autoCapitalize="characters" />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <details className="add" open={!!c || (!!plate && !vehicles?.length)}>
        <summary className="btn">+ Yeni araç</summary>
        <div className="box">
          <form action={addVehicle}>
            <input type="hidden" name="back" value="/app/araclar" />
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Plaka<input name="plate" required defaultValue={plate} placeholder="34 ABC 123" autoCapitalize="characters" /></label>
              <label>Marka<input name="brand" placeholder="Renault" /></label>
              <label>Model<input name="model" placeholder="Clio 1.0 TCe" /></label>
              <label>Model yılı<input name="year" inputMode="numeric" /></label>
              <label>Yakıt<select name="fuel" defaultValue=""><option value="">–</option>{Object.entries(FUELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Kilometre<input name="km" inputMode="numeric" /></label>
              <label>Şasi no (VIN)<input name="vin" maxLength={17} /></label>
              <label>Lastik oteli<input name="tire_hotel" placeholder="4 kış lastiği, raf B3" /></label>
              <label>Sahibi
                <select name="client_id" defaultValue={c ?? ""}>
                  <option value="">+ Yeni müşteri</option>
                  {(clients ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </label>
              <label>Yeni müşteri adı<input name="new_name" placeholder="Ad Soyad / Firma" /></label>
              <label>Telefon<input name="new_phone" type="tel" placeholder="05xx xxx xx xx" /></label>
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" />
              <span>Yeni müşteriyi KVKK kapsamında aydınlattım; bakım hatırlatmaları için iletişim iznini aldım.</span>
            </label>
            <button style={{ marginTop: 10 }}>Araç kartını aç</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Plaka</th><th>Araç</th><th>Sahibi</th><th>Kilometre</th><th>Son servis</th><th>Lastik oteli</th></tr></thead>
          <tbody>
            {(vehicles ?? []).map((v) => (
              <tr key={v.id}>
                <td><Plate p={v.plate} id={v.id} /></td>
                <td>{[v.brand, v.model, v.year].filter(Boolean).join(" ") || "–"}</td>
                <td><Link href={`/app/musteriler/${v.client_id}`}>{nm.get(v.client_id)}</Link></td>
                <td>{km(v.km)}</td>
                <td>{last.get(v.id) ? fdate(localDate(last.get(v.id)!)) : "–"}</td>
                <td>{v.tire_hotel ? <span className="tag">{v.tire_hotel}</span> : "–"}</td>
              </tr>
            ))}
            {!vehicles?.length && <tr><td colSpan={6} className="muted">{plate ? "Bu plaka kayıtlı değil. Yukarıdan yeni araç kartı açabilirsin." : "Henüz araç yok."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
