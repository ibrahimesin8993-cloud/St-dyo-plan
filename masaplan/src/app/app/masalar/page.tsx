import { requireRestaurant, type Table } from "@/lib/rest";
import { addTables, updateTable } from "../actions";
import Flash from "../Flash";

function Fields({ x, sort }: { x?: Table; sort: number }) {
  return (
    <>
      <label>{x ? "Ad" : "Ad (ilk masa)"}<input name="name" required maxLength={30} defaultValue={x?.name} placeholder="M1" /></label>
      <label>Bölüm<input name="area" required maxLength={40} list="bolumler" defaultValue={x?.area ?? "Salon"} /></label>
      <label>Kaç kişilik<input type="number" name="seats" min={1} max={60} required defaultValue={x?.seats ?? 4} /></label>
      <label>Online en az kişi<input type="number" name="min_party" min={1} max={60} required defaultValue={x?.min_party ?? 1} /></label>
      <label>Sıra<input type="number" name="sort" defaultValue={x?.sort ?? sort} /></label>
    </>
  );
}

export default async function Masalar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase } = await requireRestaurant();
  const { data } = await supabase.from("tables").select("*").order("active", { ascending: false }).order("sort").order("name");
  const list = (data ?? []) as Table[], act = list.filter((x) => x.active);
  const areas = [...new Set(list.map((x) => x.area))];
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 28, marginBottom: 8 }}>Masalar <span className="muted" style={{ fontSize: 16 }}>{act.length} masa, {act.reduce((a, x) => a + x.seats, 0)} sandalye</span></h1>
      <p className="muted">&quot;Online en az kişi&quot;: 6 kişilik masaya internetten 2 kişi oturmasın istiyorsan 4 yaz. Kalabalık gruplar için rezervasyonda birden çok masa seçebilirsin.</p>
      <datalist id="bolumler">{[...new Set([...areas, "Salon", "Bahçe", "Teras", "Cam kenarı"])].map((a) => <option key={a} value={a} />)}</datalist>
      <div className="box" key={"yeni" + list.length}>
        <h2>Masa ekle</h2>
        <form action={addTables}>
          <div className="fields"><Fields sort={list.length + 1} /><label>Kaç masa<input type="number" name="count" min={1} max={40} defaultValue={1} /></label></div>
          <label className="check"><input type="checkbox" name="online" defaultChecked /><span>Online rezervasyona açık</span></label>
          <button>Ekle</button> <span className="muted">Ad M1, kaç masa 5 dersen M1–M5 eklenir.</span>
        </form>
      </div>
      {areas.map((a) => (
        <div className="box" key={a}>
          <h2>{a}</h2>
          {list.filter((x) => x.area === a).map((x) => (
            <details key={x.id + JSON.stringify(x)} style={{ borderBottom: "1px solid var(--line)", padding: "10px 0", opacity: x.active ? 1 : 0.6 }}>
              <summary style={{ cursor: "pointer" }}><b>{x.name}</b> <span className="muted">· {x.seats} kişilik{x.min_party > 1 && ` · online en az ${x.min_party} kişi`}</span> {!x.active ? <span className="tag r">kullanım dışı</span> : !x.online && <span className="tag">yalnız telefonla</span>}</summary>
              <form action={updateTable} style={{ marginTop: 10 }}>
                <input type="hidden" name="id" value={x.id} />
                <div className="fields"><Fields x={x} sort={0} /></div>
                <div className="btns" style={{ gap: 18 }}>
                  <label className="check"><input type="checkbox" name="online" defaultChecked={x.online} /><span>Online rezervasyona açık</span></label>
                  <label className="check"><input type="checkbox" name="active" defaultChecked={x.active} /><span>Kullanımda</span></label>
                </div>
                <button className="ghost">Kaydet</button>
              </form>
            </details>
          ))}
        </div>
      ))}
    </>
  );
}
