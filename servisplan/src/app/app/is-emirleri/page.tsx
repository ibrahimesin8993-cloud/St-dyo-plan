import Link from "next/link";
import { requireShop } from "@/lib/shop";
import { WO_STATUS, fdate, localDate, normPlate, tl } from "@/lib/util";
import { openWorkOrder } from "../actions";
import Flash from "../Flash";
import { Plate, WoTag } from "../parts";

const FILTERS: [string, string][] = [["", "Atölyede"], ["hazir", "Hazır"], ["teslim", "Teslim edilen"], ["iptal", "İptal"], ["hepsi", "Tümü"]];

export default async function IsEmirleri({ searchParams }: { searchParams: Promise<{ m?: string; d?: string; q?: string; yeni?: string; p?: string; c?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireShop();
  const d = FILTERS.some(([k]) => k === sp.d) ? sp.d ?? "" : "";
  let q = supabase.from("work_order_totals").select("*").order("no", { ascending: false }).limit(300);
  if (d === "") q = q.not("status", "in", "(teslim,iptal)");
  else if (d !== "hepsi") q = q.eq("status", d);
  const [{ data: orders }, { data: vehicles }, { data: clients }] = await Promise.all([
    q,
    supabase.from("vehicles").select("id,plate,brand,model"),
    supabase.from("clients").select("id,name").order("name"),
  ]);
  const vh = new Map((vehicles ?? []).map((v) => [v.id, v]));
  const nm = new Map((clients ?? []).map((c) => [c.id, c.name]));
  const plate = normPlate(sp.q);
  const list = (orders ?? []).filter((o) => !plate || (vh.get(o.vehicle_id)?.plate ?? "").includes(plate));
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>İş emirleri</h1>
        <form style={{ display: "flex", gap: 8 }}>
          {d && <input type="hidden" name="d" value={d} />}
          <input name="q" defaultValue={sp.q} placeholder="Plaka ara" style={{ width: 180 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <div className="chips">
        {FILTERS.map(([k, t]) => <Link key={k} className={k === d ? "on" : ""} href={k ? `/app/is-emirleri?d=${k}` : "/app/is-emirleri"}>{t}</Link>)}
      </div>
      <details className="add" open={!!sp.yeni || !!sp.p}>
        <summary className="btn">+ Yeni iş emri (araç kabul)</summary>
        <div className="box">
          <form action={openWorkOrder}>
            <input type="hidden" name="back" value="/app/is-emirleri?yeni=1" />
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Plaka<input name="plate" required defaultValue={sp.p ?? ""} placeholder="34 ABC 123" autoCapitalize="characters" /></label>
              <label>Geliş km<input name="km_in" inputMode="numeric" placeholder="ör. 61000" /></label>
              <label style={{ gridColumn: "span 2" }}>Müşteri şikâyeti / talep<input name="complaint" placeholder="Periyodik bakım, ön taraftan ses geliyor" /></label>
            </div>
            <p className="muted" style={{ margin: "10px 0 6px" }}>Plaka kayıtlı değilse doldur:</p>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Kayıtlı müşteri
                <select name="client_id" defaultValue={sp.c ?? ""}>
                  <option value="">+ Yeni müşteri</option>
                  {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label>Yeni müşteri adı<input name="new_name" placeholder="Ad Soyad / Firma" /></label>
              <label>Telefon<input name="new_phone" type="tel" placeholder="05xx xxx xx xx" /></label>
              <label>Marka<input name="brand" placeholder="Fiat" /></label>
              <label>Model<input name="model" placeholder="Egea 1.4" /></label>
              <label>Model yılı<input name="year" inputMode="numeric" placeholder="2019" /></label>
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" />
              <span>Yeni müşteriyi KVKK kapsamında aydınlattım; bakım hatırlatmaları için iletişim iznini aldım. <Link href="/yasal/musteri" target="_blank">Örnek metin</Link></span>
            </label>
            <button style={{ marginTop: 10 }}>İş emrini aç</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>No</th><th>Plaka</th><th>Araç</th><th>Müşteri</th><th>Açılış</th><th>Durum</th><th className="num">Tutar</th></tr></thead>
          <tbody>
            {list.map((o) => {
              const v = vh.get(o.vehicle_id);
              return (
                <tr key={o.id}>
                  <td><Link href={`/app/is-emirleri/${o.id}`}>#{o.no}</Link></td>
                  <td><Plate p={v?.plate} id={v?.id} /></td>
                  <td>{[v?.brand, v?.model].filter(Boolean).join(" ") || "–"}</td>
                  <td><Link href={`/app/musteriler/${o.client_id}`}>{nm.get(o.client_id)}</Link></td>
                  <td>{fdate(localDate(o.opened_at))}</td>
                  <td><WoTag status={o.status} /></td>
                  <td className="num">{tl(o.total)}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={7} className="muted">{plate ? "Sonuç yok." : d === "" ? "Atölyede araç yok. Araç geldiğinde yeni iş emri aç." : `${WO_STATUS[d]?.[0] ?? "Hiç"} iş emri yok.`}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
