import { requireVenue, SPORTS } from "@/lib/venue";
import { tl } from "@/lib/util";
import { addField, toggleField, updateField } from "../actions";
import Flash from "../Flash";

function Toggle({ id, field, value, on, off }: { id: string; field: string; value: boolean; on: string; off: string }) {
  return (
    <form action={toggleField} className="inline">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={value ? "0" : "1"} />
      <button className="link">{value ? off : on}</button>
    </form>
  );
}

const Slot = ({ v }: { v?: number }) => (
  <select name="slot_minutes" defaultValue={String(v ?? 60)}><option value="60">60 dk</option><option value="90">90 dk</option><option value="120">120 dk</option></select>
);
const Sport = ({ v }: { v?: string }) => (
  <select name="sport" defaultValue={v ?? "futbol"}>{Object.entries(SPORTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
);

export default async function Sahalar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase } = await requireVenue();
  const { data } = await supabase.from("fields").select("*").order("active", { ascending: false }).order("sort").order("name");
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 26, marginBottom: 12 }}>Sahalar ve kortlar</h1>
      <p className="muted">Her saha ayrı takvimdir; aynı sahada aynı saate iki rezervasyon girilemez. Akşam fiyatı girersen o saatten sonraki seanslar akşam fiyatıyla hesaplanır (ışık ücreti). &quot;Online&quot; olanlar rezervasyon sayfanda görünür.</p>
      <div className="box">
        <h2>Yeni saha</h2>
        <form action={addField} className="grid">
          <label>Ad<input name="name" required placeholder="1. Saha (kapalı)" /></label>
          <label>Spor<Sport /></label>
          <label>Seans süresi<Slot /></label>
          <label>Gündüz fiyatı (₺)<input type="number" name="price" min={0} defaultValue={1500} required /></label>
          <label>Akşam fiyatı (₺)<input type="number" name="peak_price" min={0} placeholder="Yoksa boş bırak" /></label>
          <label>Akşam başlangıcı<input type="number" name="peak_from" min={0} max={23} defaultValue={18} /></label>
          <label>Sıra<input type="number" name="sort" defaultValue={(data?.length ?? 0) + 1} /></label>
          <label className="check" style={{ alignSelf: "center" }}><input type="checkbox" name="online" defaultChecked /><span>Online rezervasyona açık</span></label>
          <button>Ekle</button>
        </form>
      </div>
      {(data ?? []).map((f) => (
        <div key={f.id} className="box" style={{ opacity: f.active ? 1 : 0.55 }}>
          <div className="row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>{f.name} <span className="muted" style={{ fontSize: 14 }}>· {SPORTS[f.sport]} · {f.slot_minutes} dk · {tl(f.price)}{f.peak_price != null && ` / ${f.peak_from}:00 sonrası ${tl(f.peak_price)}`}</span></h2>
            <span className="btns" style={{ alignItems: "center" }}>
              <span className="muted">Online: {f.online ? "açık" : "kapalı"}</span><Toggle id={f.id} field="online" value={f.online} on="aç" off="kapat" />
              <span className="muted">{f.active ? "Aktif" : "Kullanım dışı"}</span><Toggle id={f.id} field="active" value={f.active} on="aktifleştir" off="kaldır" />
            </span>
          </div>
          <details>
            <summary className="muted" style={{ cursor: "pointer" }}>Düzenle</summary>
            <form action={updateField} className="grid" style={{ marginTop: 10 }}>
              <input type="hidden" name="id" value={f.id} />
              <label>Ad<input name="name" defaultValue={f.name} required /></label>
              <label>Spor<Sport v={f.sport} /></label>
              <label>Seans süresi<Slot v={f.slot_minutes} /></label>
              <label>Gündüz fiyatı (₺)<input type="number" name="price" min={0} defaultValue={Number(f.price)} required /></label>
              <label>Akşam fiyatı (₺)<input type="number" name="peak_price" min={0} defaultValue={f.peak_price ?? ""} /></label>
              <label>Akşam başlangıcı<input type="number" name="peak_from" min={0} max={23} defaultValue={f.peak_from} /></label>
              <button className="ghost">Kaydet</button>
            </form>
          </details>
        </div>
      ))}
      {!data?.length && <p className="muted">Henüz saha yok.</p>}
    </>
  );
}
