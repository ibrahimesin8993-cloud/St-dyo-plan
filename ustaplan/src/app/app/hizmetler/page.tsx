import { requireFirm, type Service } from "@/lib/firm";
import { PRICING, dur, months, priceText } from "@/lib/util";
import { saveService } from "../actions";
import Flash from "../Flash";

function ServiceForm({ x, sort = 0 }: { x?: Service; sort?: number }) {
  return (
    <form action={saveService} style={{ marginTop: 12 }}>
      {x ? <input type="hidden" name="id" value={x.id} /> : <input type="hidden" name="sort" value={sort} />}
      <div className="fields">
        <label>Hizmet adı<input name="name" required minLength={2} maxLength={80} defaultValue={x?.name} placeholder="Ör. Kombi bakımı" /></label>
        <label>Fiyat türü<select name="pricing" defaultValue={x?.pricing ?? "sabit"}>{Object.entries(PRICING).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Fiyat (₺)<input type="number" name="price" min={0} step="0.01" required defaultValue={x ? Number(x.price) : undefined} /></label>
        <label>Süre (saat)<input type="number" name="minutes" min={0.25} max={12} step="any" required defaultValue={(x?.minutes ?? 60) / 60} /></label>
        <label>İşçilik garantisi (ay)<input type="number" name="warranty_months" min={0} max={120} defaultValue={x?.warranty_months ?? 0} /></label>
        <label>Kısa açıklama (online sayfada)<input name="info" maxLength={200} defaultValue={x?.info ?? ""} placeholder="Ör. parça ayrıca fiyatlanır" /></label>
      </div>
      <label>Kontrol listesi (her satır bir madde)<textarea name="checklist" rows={5} defaultValue={x?.checklist.join("\n")} placeholder={"Filtre temizliği\nGaz ölçümü\nSoğutma testi"} /></label>
      <div className="btns" style={{ gap: 18 }}>
        <label className="check"><input type="checkbox" name="online" defaultChecked={x?.online ?? true} /><span>Online talep edilebilir</span></label>
        {x && <label className="check"><input type="checkbox" name="active" defaultChecked={x.active} /><span>Kullanımda</span></label>}
      </div>
      <button className={x ? "ghost" : ""}>{x ? "Kaydet" : "Hizmeti ekle"}</button>
    </form>
  );
}

export default async function Hizmetler({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, owner } = await requireFirm();
  const { data } = await supabase.from("services").select("*").order("active", { ascending: false }).order("sort").order("name");
  const list = (data ?? []) as Service[];
  return (
    <>
      <Flash m={m} />
      <h1 style={{ marginBottom: 14 }}>Hizmetler ve fiyatlar</h1>
      <p className="muted">Fiyatı görülmeden belli olmayan işleri “Keşif” yap: müşteri internetten keşif günü alır, sen yerinde bakıp teklif hazırlarsın. Keşfin fiyatı 0 ise “Ücretsiz keşif” yazar.</p>
      {!owner && <p className="note">Hizmet ve fiyatları yalnızca firma sahibi değiştirebilir.</p>}
      <div className="box">
        {list.map((x) => {
          const head = <><b>{x.name}</b> <span className="muted">{priceText(x)} · {dur(x.minutes)}{x.warranty_months > 0 && ` · ${months(x.warranty_months)} garanti`} · {x.checklist.length} maddelik liste</span> {!x.active ? <span className="tag r">kullanım dışı</span> : !x.online ? <span className="tag">yalnız telefonla</span> : !Number(x.price) && x.pricing !== "kesif" && <span className="tag r">fiyat yok, internette görünmez</span>}</>;
          return owner ? <details key={x.id + JSON.stringify(x)} className="line"><summary>{head}</summary><ServiceForm x={x} /></details> : <div key={x.id} className="line">{head}</div>;
        })}
        {!list.length && <p className="muted">Henüz hizmet yok.</p>}
      </div>
      {owner && <div className="box" key={list.length}><h2>Hizmet ekle</h2><ServiceForm sort={list.length + 1} /></div>}
    </>
  );
}
