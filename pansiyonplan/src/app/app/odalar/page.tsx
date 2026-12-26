import { requireInn, type Room, type Season } from "@/lib/inn";
import { addDays, fdate, stay, tl, today } from "@/lib/util";
import { addRooms, addSeason, deleteSeason, setClean, updateRoom } from "../actions";
import Flash from "../Flash";

function Fields({ x, sort }: { x?: Room; sort: number }) {
  return (
    <>
      <label>{x ? "Ad" : "Ad (ilk oda)"}<input name="name" required maxLength={40} defaultValue={x?.name} placeholder="101" /></label>
      <label>Tür<input name="kind" required maxLength={60} list="turler" defaultValue={x?.kind ?? "Çift kişilik oda"} /></label>
      <label>Kaç kişilik<input type="number" name="capacity" min={1} max={30} required defaultValue={x?.capacity ?? 2} /></label>
      <label>Gecelik (₺)<input type="number" name="price" min={0} step="0.01" required defaultValue={x ? Number(x.price) : undefined} /></label>
      <label>Cuma ve cumartesi (₺)<input type="number" name="weekend_price" min={0} step="0.01" defaultValue={x?.weekend_price ?? ""} placeholder="Aynı" /></label>
      <label>Kısa açıklama<input name="info" maxLength={200} defaultValue={x?.info ?? ""} placeholder="Ör. deniz manzaralı, balkon" /></label>
      <label>Sıra<input type="number" name="sort" defaultValue={x?.sort ?? sort} /></label>
    </>
  );
}

export default async function Odalar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, inn, owner } = await requireInn();
  const [{ data }, { data: ss }] = await Promise.all([
    supabase.from("rooms").select("*").order("active", { ascending: false }).order("sort").order("name"),
    supabase.from("seasons").select("*").gte("ends", addDays(today(), -30)).order("starts"),
  ]);
  const list = (data ?? []) as Room[], act = list.filter((x) => x.active), kinds = [...new Set(list.map((x) => x.kind))], seasons = (ss ?? []) as Season[];
  return (
    <>
      <Flash m={m} />
      <h1 style={{ marginBottom: 8 }}>Odalar ve fiyatlar <span className="muted">{act.length} oda, {act.reduce((a, x) => a + x.capacity, 0)} yatak</span></h1>
      {!owner && <p className="note">Oda ve fiyatları yalnızca işletme sahibi değiştirebilir. Temizlik durumunu sen de işaretleyebilirsin.</p>}
      <datalist id="turler">{[...new Set([...kinds, "Tek kişilik oda", "Çift kişilik oda", "Aile odası", "Bungalov", "Süit"])].map((a) => <option key={a} value={a} />)}</datalist>
      {kinds.map((k) => (
        <div className="box" key={k}>
          <h2>{k}</h2>
          {list.filter((x) => x.kind === k).map((x) => (
            <details key={x.id + JSON.stringify(x)} className="line" style={{ opacity: x.active ? 1 : 0.6 }}>
              <summary><b>{x.name}</b> <span className="muted">{x.capacity} kişilik · {tl(x.price)}{x.weekend_price != null && ` · hafta sonu ${tl(x.weekend_price)}`}</span> {!x.active ? <span className="tag r">kullanım dışı</span> : <>{!x.clean && <span className="tag w">temizlenecek</span>} {!x.online ? <span className="tag">yalnız telefonla</span> : !Number(x.price) && <span className="tag r">fiyat yok, internette satılmaz</span>}</>}</summary>
              <form action={setClean} style={{ margin: "10px 0" }}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="clean" value={x.clean ? "0" : "1"} /><button className="link">{x.clean ? "Temizlenecek olarak işaretle" : "Oda hazır"}</button></form>
              {owner && (
                <form action={updateRoom}>
                  <input type="hidden" name="id" value={x.id} />
                  <div className="fields"><Fields x={x} sort={0} /></div>
                  <div className="btns" style={{ gap: 18 }}>
                    <label className="check"><input type="checkbox" name="online" defaultChecked={x.online} /><span>Online satışa açık</span></label>
                    <label className="check"><input type="checkbox" name="active" defaultChecked={x.active} /><span>Kullanımda</span></label>
                  </div>
                  <button className="ghost">Kaydet</button>
                </form>
              )}
            </details>
          ))}
        </div>
      ))}
      {owner && (
        <>
          <div className="box" key={"yeni" + list.length}>
            <h2>Oda ekle</h2>
            <form action={addRooms}>
              <div className="fields"><Fields sort={list.length + 1} /><label>Kaç oda<input type="number" name="count" min={1} max={40} defaultValue={1} /></label></div>
              <label className="check"><input type="checkbox" name="online" defaultChecked /><span>Online satışa açık</span></label>
              <button>Ekle</button> <span className="muted">Ad 101, kaç oda 5 dersen 101–105 eklenir. Aynı tür odalar internette tek satırda görünür.</span>
            </form>
          </div>
          <div className="box">
            <h2>Sezon ve bayram fiyatı</h2>
            <p className="muted" style={{ marginTop: -4 }}>Bütün odaların fiyatına yüzde ekler ya da düşer. Fiyat gece gece hesaplanır; sezon ortasında başlayan konaklamada yalnızca o geceler değişir.</p>
            <form action={addSeason} className="grid" key={seasons.length}>
              <label>Ad<input name="name" required maxLength={60} placeholder="Yaz" /></label>
              <label>İlk gece<input type="date" name="starts" required /></label>
              <label>Son gece<input type="date" name="ends" required /></label>
              <label>Fiyat farkı (%)<input type="number" name="pct" min={-90} max={500} required placeholder="40 ya da -20" /></label>
              <label>En az gece<input type="number" name="min_nights" min={1} max={30} defaultValue={inn.min_nights} /></label>
              <button>Ekle</button>
            </form>
            <ul className="list" style={{ marginTop: 10 }}>{seasons.map((s) => <li key={s.id}><span><b>{s.name}</b> <span className="muted">{fdate(s.starts)} – {fdate(s.ends)} geceleri · {stay(s.starts, addDays(s.ends, 1)).split(" · ")[1]} · fiyat {s.pct >= 0 ? "+" : "−"}%{Math.abs(s.pct)} · en az {s.min_nights} gece</span></span><form action={deleteSeason}><input type="hidden" name="id" value={s.id} /><button className="danger">sil</button></form></li>)}</ul>
          </div>
        </>
      )}
    </>
  );
}
