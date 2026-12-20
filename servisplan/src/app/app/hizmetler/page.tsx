import { requireShop } from "@/lib/shop";
import { tl } from "@/lib/util";
import { addService, toggleService } from "../actions";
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
  const { supabase } = await requireShop();
  const { data } = await supabase.from("services").select("*").order("active", { ascending: false }).order("name");
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 26, marginBottom: 12 }}>Hizmetler</h1>
      <p className="muted">Randevu verirken süre ve tahmini ücret (KDV dahil) buradan gelir. &quot;Online&quot; olanlar randevu sayfanda müşterilere görünür. Bakım aralığı girersen, bu hizmet iş emrinde işçilik kalemi olarak geçtiğinde teslimde sonraki bakım kilometresi ve tarihi kendiliğinden önerilir.</p>
      <div className="box">
        <form action={addService} className="grid">
          <label>Hizmet adı<input name="name" required placeholder="Periyodik bakım" /></label>
          <label>Süre (dk)<input type="number" name="minutes" min={10} max={600} defaultValue={60} required /></label>
          <label>Tahmini ücret (₺)<input type="number" name="price" min={0} defaultValue={0} required /></label>
          <label>Bakım aralığı (km)<input type="number" name="interval_km" min={500} max={200000} placeholder="15000" /></label>
          <label>Bakım aralığı (ay)<input type="number" name="interval_months" min={1} max={60} placeholder="12" /></label>
          <label className="check" style={{ alignSelf: "center" }}><input type="checkbox" name="online" defaultChecked /><span>Online randevuya açık</span></label>
          <button>Ekle</button>
        </form>
      </div>
      <div className="box scroll">
        <table>
          <thead><tr><th>Hizmet</th><th>Süre</th><th>Ücret</th><th>Bakım aralığı</th><th>Online</th><th>Durum</th></tr></thead>
          <tbody>
            {(data ?? []).map((s) => (
              <tr key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
                <td>{s.name}</td><td>{s.minutes} dk</td><td>{tl(s.price)}</td><td>{[s.interval_km ? `${Number(s.interval_km).toLocaleString("tr-TR")} km` : "", s.interval_months ? `${s.interval_months} ay` : ""].filter(Boolean).join(" / ") || "–"}</td>
                <td>{s.online ? "Evet" : "Hayır"} <Toggle id={s.id} field="online" value={s.online} on="aç" off="kapat" /></td>
                <td>{s.active ? "Aktif" : "Kullanım dışı"} <Toggle id={s.id} field="active" value={s.active} on="aktifleştir" off="kaldır" /></td>
              </tr>
            ))}
            {!data?.length && <tr><td colSpan={6} className="muted">Henüz hizmet yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
