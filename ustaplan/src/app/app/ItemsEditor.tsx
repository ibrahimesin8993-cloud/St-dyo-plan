"use client";
import { useState } from "react";
import type { Item, Material } from "@/lib/firm";
import { UNITS, VATS, sums, tl } from "@/lib/util";

type Row = { key: number; id?: string; kind: string; material_id: string | null; name: string; qty: string; unit: string; price: string; cost: string; warranty_months: string; serial: string; by_team?: boolean };
const num = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);
let seq = 0;
const toRow = (i: Item): Row => ({ key: ++seq, id: i.id, kind: i.kind, material_id: i.material_id, name: i.name, qty: String(Number(i.qty)), unit: i.unit, price: String(Number(i.price)), cost: String(Number(i.cost)), warranty_months: String(i.warranty_months || ""), serial: i.serial ?? "", by_team: i.by_team });
const blank = (kind: string): Row => ({ key: ++seq, kind, material_id: null, name: "", qty: "1", unit: kind === "malzeme" ? "adet" : "iş", price: "", cost: "", warranty_months: "", serial: "" });

/** Teklif ve iş emri kalemleri: malzeme adı listeden seçilince birim, fiyat, maliyet ve garanti dolar */
export default function ItemsEditor({ items, materials, vat, discount, serial }: { items: Item[]; materials: Material[]; vat: number; discount: number; serial?: boolean }) {
  const [rows, setRows] = useState<Row[]>(() => (items.length ? items.map(toRow) : [blank("iscilik")]));
  const [tax, setTax] = useState(vat), [off, setOff] = useState(String(Number(discount) || ""));
  const set = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const rename = (r: Row, name: string) => {
    const m = r.kind === "malzeme" ? materials.find((x) => x.name === name) : undefined;
    set(r.key, m ? { name, material_id: m.id, unit: m.unit, price: String(Number(m.price)), cost: String(Number(m.cost)), warranty_months: String(m.warranty_months || "") } : { name, material_id: null });
  };
  const lines = rows.map((r) => ({ qty: num(r.qty), price: num(r.price), cost: num(r.cost) })), t = sums(lines, num(off), tax);
  const cost = lines.reduce((a, l) => a + l.qty * l.cost, 0), net = Math.max(0, t.sub - num(off));
  const payload = rows.filter((r) => r.name.trim() && num(r.qty) > 0).map(({ id, kind, material_id, name, qty, unit, price, cost, warranty_months, serial }) => ({ id, kind, material_id, name, qty, unit, price, cost, warranty_months, serial }));
  return (
    <>
      <input type="hidden" name="items" value={JSON.stringify(payload)} />
      <input type="hidden" name="known" value={items.map((i) => i.id).filter(Boolean).join(",")} />
      <datalist id="malzemeler">{materials.map((m) => <option key={m.id} value={m.name}>{`${tl(m.price)} / ${m.unit}`}</option>)}</datalist>
      <datalist id="birimler">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
      {rows.map((r) => (
        <div className="item" key={r.key} role="group" aria-label={r.name || "Yeni kalem"}>
          <label className="nm">{r.kind === "malzeme" ? "Malzeme" : "İşçilik"}{r.by_team && " (ekip sahada ekledi)"}<input value={r.name} maxLength={120} required list={r.kind === "malzeme" ? "malzemeler" : undefined} onChange={(e) => rename(r, e.target.value)} placeholder={r.kind === "malzeme" ? "Listeden seç ya da yaz" : "Ör. tesisat yenileme"} aria-label="Kalem adı" /></label>
          <label>Miktar<input value={r.qty} inputMode="decimal" required onChange={(e) => set(r.key, { qty: e.target.value })} aria-label="Miktar" /></label>
          <label>Birim<input value={r.unit} maxLength={12} required list="birimler" onChange={(e) => set(r.key, { unit: e.target.value })} aria-label="Birim" /></label>
          <label>Birim fiyat (₺)<input value={r.price} inputMode="decimal" onChange={(e) => set(r.key, { price: e.target.value })} placeholder="0" aria-label="Birim fiyat" /></label>
          <span className="sum">{tl(num(r.qty) * num(r.price))}</span>
          <button type="button" className="danger" style={{ minHeight: 44 }} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label={`${r.name || "Kalem"} sil`}>✕</button>
          <div className="sub">
            <label>Maliyet<input value={r.cost} inputMode="decimal" onChange={(e) => set(r.key, { cost: e.target.value })} placeholder="0" aria-label="Birim maliyet" /></label>
            {r.kind === "malzeme" && <label>Ürün garantisi (ay)<input value={r.warranty_months} inputMode="numeric" onChange={(e) => set(r.key, { warranty_months: e.target.value.replace(/\D/g, "") })} placeholder="yok" aria-label="Ürün garantisi (ay)" /></label>}
            {serial && r.kind === "malzeme" && <label>Seri no<input className="wide" value={r.serial} maxLength={60} onChange={(e) => set(r.key, { serial: e.target.value })} aria-label="Seri no" /></label>}
          </div>
        </div>
      ))}
      <div className="btns" style={{ marginTop: 12 }}>
        <button type="button" className="ghost" onClick={() => setRows((rs) => [...rs, blank("iscilik")])}>+ İşçilik</button>
        <button type="button" className="ghost" onClick={() => setRows((rs) => [...rs, blank("malzeme")])}>+ Malzeme</button>
      </div>
      <div className="totals">
        <div><span>Ara toplam</span><b>{tl(t.sub)}</b></div>
        <div><label htmlFor="indirim" style={{ margin: 0 }}>İndirim (₺)</label><input id="indirim" name="discount" value={off} inputMode="decimal" onChange={(e) => setOff(e.target.value)} placeholder="0" /></div>
        <div><label htmlFor="kdv" style={{ margin: 0 }}>KDV</label><select id="kdv" name="vat" value={tax} onChange={(e) => setTax(Number(e.target.value))}>{Object.entries(VATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        {tax > 0 && <div><span>KDV tutarı</span><b>{tl(t.vat)}</b></div>}
        <div className="big"><span>Toplam</span><span>{tl(t.total)}</span></div>
      </div>
      {cost > 0 && <p className="muted" style={{ textAlign: "right" }}>Maliyet {tl(cost)}, sana kalan {tl(net - cost)}{tax > 0 && " (KDV hariç)"}. Müşteri ve ekip bunu görmez.</p>}
    </>
  );
}
