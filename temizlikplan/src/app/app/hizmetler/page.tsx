import { requireFirm, type Service } from "@/lib/firm";
import { UNIT, dur, tl } from "@/lib/util";
import { saveService } from "../actions";
import Flash from "../Flash";
import UnitFields from "./UnitFields";

function ServiceForm({ x, sort = 0 }: { x?: Service; sort?: number }) {
  return (
    <form action={saveService} style={{ marginTop: 12 }}>
      {x ? <input type="hidden" name="id" value={x.id} /> : <input type="hidden" name="sort" value={sort} />}
      <div className="fields">
        <label>Hizmet adı<input name="name" required minLength={2} maxLength={80} defaultValue={x?.name} placeholder="Ör. Ev temizliği 4+1" /></label>
        <UnitFields x={x} />
        <label>Kısa açıklama (online sayfada)<input name="info" maxLength={200} defaultValue={x?.info ?? ""} placeholder="Ör. malzeme dahil" /></label>
      </div>
      <label>Kontrol listesi (her satır bir madde)<textarea name="checklist" rows={5} defaultValue={x?.checklist.join("\n")} placeholder={"Mutfak tezgâhı\nBanyo\nZemin silme"} /></label>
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
      {!owner && <p className="note">Hizmet ve fiyatları yalnızca firma sahibi değiştirebilir.</p>}
      <div className="box">
        {list.map((x) => {
          const head = <><b>{x.name}</b> <span className="muted">{tl(x.price)}{x.unit !== "is" && ` / ${UNIT[x.unit]}, en az ${tl(x.min_price)}`} · {x.unit === "is" ? dur(x.minutes) : `${dur(x.minutes)} + her ${UNIT[x.unit]} için ${Number(x.unit_minutes).toLocaleString("tr-TR")} dk`} · {x.checklist.length} maddelik liste</span> {!x.active ? <span className="tag r">kullanım dışı</span> : !x.online ? <span className="tag">yalnız telefonla</span> : !Number(x.price) && <span className="tag r">fiyat yok, internette görünmez</span>}</>;
          return owner ? <details key={x.id + JSON.stringify(x)} className="line"><summary>{head}</summary><ServiceForm x={x} /></details> : <div key={x.id} className="line">{head}</div>;
        })}
        {!list.length && <p className="muted">Henüz hizmet yok.</p>}
      </div>
      {owner && <div className="box" key={list.length}><h2>Hizmet ekle</h2><ServiceForm sort={list.length + 1} /></div>}
    </>
  );
}
