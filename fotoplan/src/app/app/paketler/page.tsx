import { requireStudio, type Package } from "@/lib/studio";
import { dur, tl } from "@/lib/util";
import { savePackage } from "../actions";
import Flash from "../Flash";

function PackageForm({ x, sort = 0 }: { x?: Package; sort?: number }) {
  const num = (name: string, label: string, v: number | undefined, o: { min?: number; max?: number; step?: string } = {}) => <label>{label}<input type="number" name={name} min={o.min ?? 0} max={o.max} step={o.step ?? "0.01"} required defaultValue={v} /></label>;
  return (
    <form action={savePackage} style={{ marginTop: 12 }}>
      {x ? <input type="hidden" name="id" value={x.id} /> : <input type="hidden" name="sort" value={sort} />}
      <div className="fields">
        <label>Paket adı<input name="name" required minLength={2} maxLength={80} defaultValue={x?.name} placeholder="Ör. Düğün hikâyesi" /></label>
        {num("price", "Fiyat (₺)", x ? Number(x.price) : undefined)}
        {num("deposit", "Kapora (₺)", x ? Number(x.deposit) : 0)}
        {num("cost", "Albüm, baskı gideri (₺)", x ? Number(x.cost) : 0)}
        {num("hours", "Süre (saat)", (x?.minutes ?? 120) / 60, { min: 0.25, max: 24, step: "any" })}
        {num("people", "Kaç kişi gider", x?.people ?? 1, { min: 1, max: 10, step: "1" })}
        {num("select_limit", "Müşteri kaç fotoğraf seçer (0 = seçim yok)", x?.select_limit ?? 0, { max: 1000, step: "1" })}
        {num("delivery_days", "Kaç günde teslim", x?.delivery_days ?? 30, { max: 365, step: "1" })}
      </div>
      <label>Kısa açıklama (online sayfada)<input name="info" maxLength={200} defaultValue={x?.info ?? ""} placeholder="Ör. hazırlıktan ilk dansa kadar" /></label>
      <div className="fields" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))" }}>
        <label>Pakette neler var (her satır bir madde)<textarea name="includes" rows={5} defaultValue={x?.includes.join("\n")} placeholder={"50 rötuşlu fotoğraf\n30x60 panoramik albüm"} /></label>
        <label>Ekibin çekim listesi (her satır bir madde)<textarea name="checklist" rows={5} defaultValue={x?.checklist.join("\n")} placeholder={"Yüzük ve detaylar\nAile fotoğrafı"} /></label>
      </div>
      <div className="btns" style={{ gap: 18 }}>
        <label className="check"><input type="checkbox" name="needs_room" defaultChecked={x?.needs_room} /><span>Stüdyoda çekilir, salon gerekir</span></label>
        <label className="check"><input type="checkbox" name="has_print" defaultChecked={x?.has_print} /><span>Albüm ya da baskı var</span></label>
        <label className="check"><input type="checkbox" name="online" defaultChecked={x?.online ?? true} /><span>İnternetten alınabilir</span></label>
        {x && <label className="check"><input type="checkbox" name="active" defaultChecked={x.active} /><span>Satışta</span></label>}
      </div>
      <button className={x ? "ghost" : ""}>{x ? "Kaydet" : "Paketi ekle"}</button>
    </form>
  );
}

export default async function Paketler({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, owner } = await requireStudio();
  const { data } = await supabase.from("packages").select("*").order("active", { ascending: false }).order("sort").order("name");
  const list = (data ?? []) as Package[];
  return (
    <>
      <Flash m={m} />
      <h1 style={{ marginBottom: 14 }}>Paketler</h1>
      <p className="muted">Çekim eklerken fiyat, kapora, süre, kaç kişi gideceği ve teslim günü buradan dolar. Sonradan değiştirdiğin fiyat, yazılmış çekimleri etkilemez.</p>
      {!owner && <p className="note">Paketleri yalnızca stüdyo sahibi değiştirebilir.</p>}
      <div className="box">
        {list.map((x) => {
          const head = <><b>{x.name}</b> <span className="muted">{tl(x.price)}, kapora {tl(x.deposit)} · {dur(x.minutes)} · {x.people} kişi{x.needs_room && ", stüdyoda"} · {x.select_limit > 0 && `${x.select_limit} fotoğraf seçimi, `}{x.delivery_days} günde teslim</span> {!x.active ? <span className="tag r">satışta değil</span> : !x.online ? <span className="tag">yalnız telefonla</span> : !Number(x.price) && <span className="tag r">fiyat yok, internette görünmez</span>}</>;
          return owner ? <details key={x.id + JSON.stringify(x)} className="line"><summary>{head}</summary><PackageForm x={x} /></details> : <div key={x.id} className="line">{head}</div>;
        })}
        {!list.length && <p className="muted">Henüz paket yok.</p>}
      </div>
      {owner && <div className="box" key={list.length}><h2>Paket ekle</h2><PackageForm sort={list.length + 1} /></div>}
    </>
  );
}
