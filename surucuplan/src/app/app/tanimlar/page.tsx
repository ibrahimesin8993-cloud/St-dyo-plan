import { requireOffice } from "@/lib/school";
import { fdate, tl, today } from "@/lib/util";
import { saveInstructor, savePackage, saveVehicle } from "../actions";
import Flash from "../Flash";

type Pack = { id: string; name: string; license: string; drive_hours: number; price: number; online: boolean; active: boolean };
type Car = { id: string; plate: string; model: string | null; gearbox: string; inspection_until: string | null; insurance_until: string | null; active: boolean };
type Teacher = { id: string; name: string; phone: string | null; vehicle_id: string | null; active: boolean };

const Active = ({ on }: { on: boolean }) => <label className="check"><input type="checkbox" name="active" defaultChecked={on} /><span>Kullanımda</span></label>;

function PackForm({ p }: { p?: Pack }) {
  return (
    <form action={savePackage}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="fields">
        <label>Paket adı<input name="name" required maxLength={80} defaultValue={p?.name} placeholder="B sınıfı manuel" /></label>
        <label>Belge sınıfı<input name="license" required maxLength={10} defaultValue={p?.license ?? "B"} /></label>
        <label>Zorunlu direksiyon dersi<input type="number" name="drive_hours" min={0} max={60} required defaultValue={p?.drive_hours ?? 14} /></label>
        <label>Kurs ücreti (₺)<input type="number" name="price" min={0} required defaultValue={p ? Number(p.price) : undefined} /></label>
      </div>
      <label className="check"><input type="checkbox" name="online" defaultChecked={p?.online ?? true} /><span>Online ön kayıt sayfasında göster</span></label>
      {p && <Active on={p.active} />}
      <button className={p ? "ghost" : ""}>{p ? "Kaydet" : "Paket ekle"}</button>
    </form>
  );
}
function CarForm({ c }: { c?: Car }) {
  return (
    <form action={saveVehicle}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="fields">
        <label>Plaka<input name="plate" required maxLength={15} defaultValue={c?.plate} placeholder="34 ABC 123" /></label>
        <label>Model<input name="model" maxLength={60} defaultValue={c?.model ?? ""} /></label>
        <label>Vites<select name="gearbox" defaultValue={c?.gearbox ?? "manuel"}><option value="manuel">Manuel</option><option value="otomatik">Otomatik</option></select></label>
        <label>Muayene bitişi<input type="date" name="inspection_until" defaultValue={c?.inspection_until ?? ""} /></label>
        <label>Trafik sigortası bitişi<input type="date" name="insurance_until" defaultValue={c?.insurance_until ?? ""} /></label>
      </div>
      {c && <Active on={c.active} />}
      <button className={c ? "ghost" : ""}>{c ? "Kaydet" : "Araç ekle"}</button>
    </form>
  );
}
function TeacherForm({ i, cars }: { i?: Teacher; cars: Car[] }) {
  return (
    <form action={saveInstructor}>
      {i && <input type="hidden" name="id" value={i.id} />}
      <div className="fields">
        <label>Ad soyad<input name="name" required minLength={2} maxLength={80} defaultValue={i?.name} /></label>
        <label>Telefon<input name="phone" type="tel" defaultValue={i?.phone ?? ""} /></label>
        <label>Genelde kullandığı araç<select name="vehicle_id" defaultValue={i?.vehicle_id ?? ""}><option value="">Seçilmedi</option>{cars.map((c) => <option key={c.id} value={c.id}>{c.plate}</option>)}</select></label>
      </div>
      {i && <Active on={i.active} />}
      <button className={i ? "ghost" : ""}>{i ? "Kaydet" : "Usta öğretici ekle"}</button>
    </form>
  );
}

export default async function Tanimlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase } = await requireOffice();
  const [{ data: packs }, { data: cars }, { data: teachers }] = await Promise.all([
    supabase.from("packages").select("*").order("active", { ascending: false }).order("sort").order("name"),
    supabase.from("vehicles").select("*").order("active", { ascending: false }).order("plate"),
    supabase.from("instructors").select("*").order("active", { ascending: false }).order("sort").order("name"),
  ]);
  const P = (packs ?? []) as Pack[], C = (cars ?? []) as Car[], T = (teachers ?? []) as Teacher[];
  const t = today();
  const plate = new Map(C.map((c) => [c.id, c.plate]));
  const off = <span className="tag r">pasif</span>;
  const date = (d: string | null) => (d ? <span style={{ color: d < t ? "var(--bad)" : undefined }}>{fdate(d)} {d.slice(0, 4)}</span> : "–");
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 26, marginBottom: 14 }}>Paketler, usta öğreticiler ve araçlar</h1>
      <div className="grid2">
        <div className="box">
          <h2>Kurs paketleri</h2>
          {P.map((p) => (
            <details key={p.id} className="item">
              <summary><b>{p.name}</b> <span className="muted">· {p.license} · {p.drive_hours} direksiyon dersi · {tl(p.price)}{p.online ? " · online" : ""}</span> {!p.active && off}</summary>
              <PackForm p={p} />
            </details>
          ))}
          <details className="item" open={!P.length}><summary className="link">+ Yeni paket</summary><PackForm /></details>
          <p className="muted">Ders saatini kendi belge sınıfının güncel mevzuatına göre gir. Değişiklik yalnızca yeni kayıtlara uygulanır.</p>
        </div>
        <div className="box">
          <h2>Usta öğreticiler</h2>
          {T.map((i) => (
            <details key={i.id} className="item">
              <summary><b>{i.name}</b> <span className="muted">{i.vehicle_id ? `· ${plate.get(i.vehicle_id)}` : ""}</span> {!i.active && off}</summary>
              <TeacherForm i={i} cars={C.filter((c) => c.active || c.id === i.vehicle_id)} />
            </details>
          ))}
          <details className="item" open={!T.length}><summary className="link">+ Yeni usta öğretici</summary><TeacherForm cars={C.filter((c) => c.active)} /></details>
        </div>
        <div className="box">
          <h2>Araçlar</h2>
          {C.map((c) => (
            <details key={c.id} className="item">
              <summary><b>{c.plate}</b> <span className="muted">{c.model ? `· ${c.model} ` : ""}· {c.gearbox} · muayene {date(c.inspection_until)} · sigorta {date(c.insurance_until)}</span> {!c.active && off}</summary>
              <CarForm c={c} />
            </details>
          ))}
          <details className="item" open={!C.length}><summary className="link">+ Yeni araç</summary><CarForm /></details>
          <p className="muted">Muayene veya sigorta bitişine 30 gün kala panelde uyarı çıkar.</p>
        </div>
      </div>
    </>
  );
}
