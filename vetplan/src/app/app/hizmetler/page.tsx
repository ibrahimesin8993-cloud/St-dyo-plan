import { requireClinic, LANES } from "@/lib/clinic";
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
  const { supabase } = await requireClinic();
  const { data } = await supabase.from("services").select("*").order("active", { ascending: false }).order("lane").order("name");
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 26, marginBottom: 12 }}>Hizmetler</h1>
      <p className="muted">Randevu verirken süre ve ücret buradan gelir. &quot;Online&quot; olanlar randevu sayfanda hayvan sahiplerine görünür. Hekim ve kuaför randevuları ayrı takvimdedir, aynı saatte çakışmaz. &quot;Aşı tekrarı&quot; girilen hizmette randevu &quot;Geldi&quot; olunca aşı karnesine yazılır ve sonraki doz planlanır.</p>
      <div className="box">
        <form action={addService} className="grid">
          <label>Hizmet adı<input name="name" required placeholder="Karma aşı" /></label>
          <label>Takvim<select name="lane" defaultValue="hekim"><option value="hekim">Hekim / muayene</option><option value="kuafor">Kuaför / bakım</option></select></label>
          <label>Süre (dk)<input type="number" name="minutes" min={5} max={480} defaultValue={30} required /></label>
          <label>Ücret (₺)<input type="number" name="price" min={0} defaultValue={0} required /></label>
          <label>Aşı tekrarı (gün)<input type="number" name="vaccine_days" min={7} max={1095} placeholder="Aşı değilse boş" /></label>
          <label className="check" style={{ alignSelf: "center" }}><input type="checkbox" name="online" defaultChecked /><span>Online randevuya açık</span></label>
          <button>Ekle</button>
        </form>
      </div>
      <div className="box scroll">
        <table>
          <thead><tr><th>Hizmet</th><th>Takvim</th><th>Süre</th><th>Ücret</th><th>Aşı tekrarı</th><th>Online</th><th>Durum</th></tr></thead>
          <tbody>
            {(data ?? []).map((s) => (
              <tr key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
                <td>{s.name}</td><td>{LANES[s.lane]}</td><td>{s.minutes} dk</td><td>{tl(s.price)}</td><td>{s.vaccine_days ? `${s.vaccine_days} gün` : "–"}</td>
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
