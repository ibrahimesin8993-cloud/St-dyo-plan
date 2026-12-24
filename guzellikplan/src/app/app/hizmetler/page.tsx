import { requireCenter } from "@/lib/center";
import { tl } from "@/lib/util";
import { addRoom, addService, setServiceRoom, toggleRoom, toggleService } from "../actions";
import Flash from "../Flash";

function Toggle({ id, field, value, on, off }: { id: string; field: string; value: boolean; on: string; off: string }) {
  return (
    <form action={toggleService} className="inline">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={value ? "0" : "1"} />
      <button className="link">{value ? off : on}</button>
    </form>
  );
}

export default async function Hizmetler({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, role } = await requireCenter();
  const [{ data }, { data: rooms }] = await Promise.all([
    supabase.from("services").select("*").order("active", { ascending: false }).order("name"),
    supabase.from("rooms").select("*").order("created_at"),
  ]);
  const active = (rooms ?? []).filter((r) => r.active);
  const rm = new Map((rooms ?? []).map((r) => [r.id, r]));
  const owner = role === "owner";
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 26, marginBottom: 12 }}>Hizmetler ve odalar</h1>
      <div className="box">
        <h2>Odalar / cihazlar</h2>
        <p className="muted">Her hizmet bir odada veya cihazda yapılır. Aynı oda / cihaz için aynı saate iki randevu verilmez; farklı odalarda aynı anda randevu olabilir.</p>
        <ul className="list">
          {(rooms ?? []).map((r) => (
            <li key={r.id} style={{ opacity: r.active ? 1 : 0.5 }}>
              <span>{r.name}{!r.active && " · kullanım dışı"}</span>
              {owner && (
                <form action={toggleRoom} className="inline">
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="value" value={r.active ? "0" : "1"} />
                  <button className="link">{r.active ? "kaldır" : "aktifleştir"}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {owner && (
          <form action={addRoom} className="grid" style={{ marginTop: 10 }}>
            <label>Yeni oda / cihaz<input name="name" required maxLength={60} placeholder="Ör. Lazer cihazı 2" /></label>
            <button className="ghost">Ekle</button>
          </form>
        )}
      </div>
      <p className="muted">Randevu verirken süre, ücret ve oda buradan gelir. Paket önerisi, müşteri kartında paket satarken otomatik dolar. &quot;Online&quot; olanlar randevu sayfanda görünür.</p>
      <div className="box">
        <form action={addService} className="grid">
          <label>Hizmet adı<input name="name" required placeholder="Lazer epilasyon · tüm bacak" /></label>
          <label>Süre (dk)<input type="number" name="minutes" min={10} max={240} defaultValue={45} required /></label>
          <label>Tek seans (₺)<input type="number" name="price" min={0} defaultValue={0} required /></label>
          <label>Oda / cihaz<select name="room_id">{active.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <label>Paket seans sayısı<input type="number" name="package_sessions" min={2} max={50} placeholder="Ör. 8" /></label>
          <label>Paket fiyatı (₺)<input type="number" name="package_price" min={0} /></label>
          <label className="check" style={{ alignSelf: "center" }}><input type="checkbox" name="online" defaultChecked /><span>Online randevuya açık</span></label>
          <button>Ekle</button>
        </form>
      </div>
      <div className="box scroll">
        <table>
          <thead><tr><th>Hizmet</th><th>Süre</th><th>Tek seans</th><th>Paket</th><th>Oda / cihaz</th><th>Online</th><th>Durum</th></tr></thead>
          <tbody>
            {(data ?? []).map((s) => (
              <tr key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
                <td>{s.name}</td><td>{s.minutes} dk</td><td>{tl(s.price)}</td>
                <td>{s.package_sessions ? `${s.package_sessions} seans · ${tl(s.package_price)}` : "–"}</td>
                <td>
                  <form action={setServiceRoom} className="btns" style={{ flexWrap: "nowrap" }}>
                    <input type="hidden" name="id" value={s.id} />
                    <select name="room_id" defaultValue={s.room_id ?? ""} style={{ minWidth: 130 }} aria-label="Oda / cihaz">
                      {!s.room_id && <option value="">Seçilmedi</option>}
                      {(rooms ?? []).filter((r) => r.active || r.id === s.room_id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                    <button className="link">kaydet</button>
                  </form>
                  {s.room_id && !rm.get(s.room_id)?.active && <span className="tag r">oda kullanım dışı</span>}
                </td>
                <td>{s.online ? "Evet" : "Hayır"} <Toggle id={s.id} field="online" value={s.online} on="aç" off="kapat" /></td>
                <td>{s.active ? "Aktif" : "Kullanım dışı"} <Toggle id={s.id} field="active" value={s.active} on="aktifleştir" off="kaldır" /></td>
              </tr>
            ))}
            {!data?.length && <tr><td colSpan={7} className="muted">Henüz hizmet yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
