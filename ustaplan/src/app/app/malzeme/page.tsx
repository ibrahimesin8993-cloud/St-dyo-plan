import { requireFirm, type Material, type Stock } from "@/lib/firm";
import { UNITS, amount, fdate, months, tl } from "@/lib/util";
import { addStock, saveMaterial } from "../actions";
import Flash from "../Flash";

function MaterialForm({ x }: { x?: Material }) {
  return (
    <form action={saveMaterial} style={{ marginTop: 10 }}>
      {x && <input type="hidden" name="id" value={x.id} />}
      <div className="fields">
        <label>Malzeme adı<input name="name" required minLength={2} maxLength={100} defaultValue={x?.name} placeholder="Ör. PPR boru 32 mm" /></label>
        <label>Birim<input name="unit" list="birimler" required maxLength={12} defaultValue={x?.unit ?? "adet"} /></label>
        <label>Alış fiyatı (₺)<input type="number" name="cost" min={0} step="0.01" defaultValue={x ? Number(x.cost) : undefined} /></label>
        <label>Satış fiyatı (₺)<input type="number" name="price" min={0} step="0.01" required defaultValue={x ? Number(x.price) : undefined} /></label>
        <label>Elde en az kaç olsun<input type="number" name="min_stock" min={0} step="0.01" defaultValue={x ? Number(x.min_stock) : 0} /></label>
        <label>Ürün garantisi (ay)<input type="number" name="warranty_months" min={0} max={120} defaultValue={x?.warranty_months ?? 0} /></label>
        {!x && <label>Şu an elde kaç var<input type="number" name="stock" min={0} step="0.01" defaultValue={0} /></label>}
      </div>
      {x && <label className="check"><input type="checkbox" name="active" defaultChecked={x.active} /><span>Kullanımda</span></label>}
      <button className={x ? "ghost" : ""}>{x ? "Kaydet" : "Malzemeyi ekle"}</button>
    </form>
  );
}

export default async function Malzeme({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase } = await requireFirm();
  const [{ data: ms }, { data: ss }, { data: mv }] = await Promise.all([
    supabase.from("materials").select("*").order("active", { ascending: false }).order("name"),
    supabase.from("material_stock").select("*"),
    supabase.from("stock_moves").select("*, materials(name, unit)").order("created_at", { ascending: false }).limit(12),
  ]);
  const list = (ms ?? []) as Material[], st = new Map(((ss ?? []) as Stock[]).map((x) => [x.material_id, x]));
  const live = list.filter((x) => x.active), need = live.filter((x) => Number(st.get(x.id)?.missing) > 0), buy = need.reduce((a, x) => a + Number(st.get(x.id)!.missing) * Number(x.cost), 0);
  const moves = (mv ?? []) as unknown as { id: string; qty: number; note: string | null; date: string; materials: { name: string; unit: string } | null }[];
  return (
    <>
      <Flash m={m} />
      <datalist id="birimler">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
      <h1 style={{ marginBottom: 8 }}>Malzeme <span className="muted">elde {tl(live.reduce((a, x) => a + Math.max(0, Number(st.get(x.id)?.stock ?? 0)) * Number(x.cost), 0))} değerinde</span></h1>
      <p className="muted">Planlı işlerin kalemleri malzemeyi ayırır, ekip işe başlayınca stoktan düşer. Ekibin sahada eklediği malzeme de sayılır.</p>
      {need.length > 0 && (
        <div className="box alert">
          <h2>Alınacaklar <span className="muted">yaklaşık {tl(buy)}</span></h2>
          <ul className="list">{need.map((x) => { const s = st.get(x.id)!; return <li key={x.id}><span><b>{amount(s.missing, x.unit)} {x.name}</b> <span className="muted">elde {amount(s.stock, x.unit)}{Number(s.reserved) > 0 && `, planlı işlere ayrılan ${amount(s.reserved, x.unit)}`}</span></span><span>{tl(Number(s.missing) * Number(x.cost))}</span></li>; })}</ul>
        </div>
      )}
      <div className="grid2">
        <div className="box" key={"hareket" + moves[0]?.id}>
          <h2>Alım, sayım, fire</h2>
          <form action={addStock}>
            <div className="fields">
              <label>Malzeme<select name="material_id" required>{live.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
              <label>Ne oldu<select name="kind"><option value="alim">Satın aldım</option><option value="sayim">Saydım, elde bu kadar var</option><option value="fire">Fire / kayıp</option></select></label>
              <label>Miktar<input type="number" name="qty" min={0} step="0.01" required /></label>
              <label>Not<input name="note" maxLength={80} placeholder="Ör. Koçtaş fişi" /></label>
            </div>
            <button>Stoğu güncelle</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>{moves.map((v) => <li key={v.id}><span>{v.materials?.name} <span className="muted">{fdate(v.date)}{v.note && ` · ${v.note}`}</span></span><b>{Number(v.qty) > 0 && "+"}{amount(v.qty, v.materials?.unit ?? "")}</b></li>)}</ul>
        </div>
        <div className="box" key={"yeni" + list.length}><h2>Yeni malzeme</h2><MaterialForm /></div>
      </div>
      <div className="box">
        <h2>Liste <span className="muted">{live.length}</span></h2>
        {list.map((x) => {
          const s = st.get(x.id), free = Number(s?.free ?? 0);
          return (
            <details key={x.id + JSON.stringify(x)} className="line">
              <summary><b>{x.name}</b> <span className="muted">elde {amount(s?.stock ?? 0, x.unit)}{Number(s?.reserved) > 0 && `, ${amount(s!.reserved, x.unit)} ayrıldı`} · alış {tl(x.cost)}, satış {tl(x.price)}{x.warranty_months > 0 && ` · ${months(x.warranty_months)} garanti`}</span> {!x.active ? <span className="tag r">kapalı</span> : free < 0 ? <span className="tag r">yetmiyor</span> : Number(s?.missing) > 0 && <span className="tag w">azaldı</span>}</summary>
              <MaterialForm x={x} />
            </details>
          );
        })}
        {!list.length && <p className="muted">Henüz malzeme yok.</p>}
      </div>
    </>
  );
}
