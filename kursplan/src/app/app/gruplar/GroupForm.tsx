import type { Group } from "@/lib/center";
import { DAYS, hhmm } from "@/lib/util";

/** Grup ekleme ve düzenleme formu alanları */
export default function GroupFields({ g }: { g?: Group }) {
  return (
    <>
      <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
        <label>Grup adı<input name="name" required defaultValue={g?.name} placeholder="8. sınıf LGS Matematik" /></label>
        <label>Ders / branş<input name="subject" defaultValue={g?.subject ?? ""} placeholder="Matematik" /></label>
        <label>Öğretmen<input name="teacher" defaultValue={g?.teacher ?? ""} placeholder="Ayşe Hoca" /></label>
        <label>Başlangıç<input type="time" name="start_time" required defaultValue={hhmm(g?.start_time) || "17:00"} /></label>
        <label>Bitiş<input type="time" name="end_time" required defaultValue={hhmm(g?.end_time) || "18:30"} /></label>
        <label>Kontenjan<input type="number" name="capacity" min={1} max={200} required defaultValue={g?.capacity ?? 12} /></label>
        <label>Aylık ücret (₺)<input type="number" name="monthly_fee" min={0} required defaultValue={g ? Number(g.monthly_fee) : 0} /></label>
      </div>
      <p className="muted" style={{ margin: "8px 0 4px" }}>Ders günleri</p>
      <div className="chips">
        {DAYS.map((d, i) => (
          <label key={d} className="check" style={{ margin: 0 }}><input type="checkbox" name="days" value={i} defaultChecked={g?.days.includes(i)} /><span>{d}</span></label>
        ))}
      </div>
      <label className="check"><input type="checkbox" name="online" defaultChecked={g ? g.online : true} /><span>Online ön kayıt sayfasında göster</span></label>
    </>
  );
}
