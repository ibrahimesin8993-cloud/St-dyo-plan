import Link from "next/link";
import { requireOffice, type Klass } from "@/lib/school";
import { tl } from "@/lib/util";
import { saveClass } from "../actions";
import Flash from "../Flash";

function ClassForm({ c }: { c?: Klass }) {
  return (
    <form action={saveClass}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="fields">
        <label>Sınıf adı<input name="name" required maxLength={60} defaultValue={c?.name} placeholder="Papatyalar" /></label>
        <label>Yaş grubu<input name="ages" maxLength={40} defaultValue={c?.ages ?? ""} placeholder="25-48 ay" /></label>
        <label>Öğretmen<input name="teacher" maxLength={80} defaultValue={c?.teacher ?? ""} /></label>
        <label>Kontenjan<input type="number" name="capacity" min={1} max={100} required defaultValue={c?.capacity ?? 20} /></label>
        <label>Aylık ücret (₺)<input type="number" name="monthly_fee" min={0} step="0.01" required defaultValue={c ? Number(c.monthly_fee) : undefined} /></label>
      </div>
      <label className="check"><input type="checkbox" name="online" defaultChecked={c?.online ?? true} /><span>Online ön kayıt sayfasında göster</span></label>
      {c && <label className="check"><input type="checkbox" name="active" defaultChecked={c.active} /><span>Kullanımda</span></label>}
      <button className={c ? "ghost" : ""}>{c ? "Kaydet" : "Sınıf ekle"}</button>
    </form>
  );
}

export default async function Siniflar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase } = await requireOffice();
  const [{ data }, { data: kids }] = await Promise.all([
    supabase.from("classes").select("*").order("active", { ascending: false }).order("sort").order("name"),
    supabase.from("children").select("class_id,status").in("status", ["aktif", "aday"]),
  ]);
  const list = (data ?? []) as Klass[];
  const count = (id: string, st: string) => (kids ?? []).filter((k) => k.class_id === id && k.status === st).length;
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 26, marginBottom: 14 }}>Sınıflar</h1>
      <div className="grid2">
        {list.map((c) => {
          const n = count(c.id, "aktif"), w = count(c.id, "aday");
          return (
            <div className="box" key={c.id + JSON.stringify(c)}>
              <h2>{c.name} {c.ages && <span className="muted">· {c.ages}</span>} {!c.active && <span className="tag r">pasif</span>}</h2>
              <p className="muted" style={{ margin: 0 }}>{c.teacher ?? "Öğretmen girilmedi"} · {tl(c.monthly_fee)} / ay{c.online ? " · online kayıtta" : ""}</p>
              <div className="prog"><i style={{ width: `${Math.min(100, (n / c.capacity) * 100)}%` }} /></div>
              <p style={{ margin: "4px 0 8px" }}><Link href={`/app/cocuklar?s=${c.id}`}>{n} / {c.capacity} çocuk</Link>{w > 0 && <> · <Link href={`/app/cocuklar?durum=aday&s=${c.id}`}>{w} aday</Link></>}</p>
              <details><summary className="link" style={{ cursor: "pointer" }}>Düzenle</summary><div style={{ marginTop: 8 }}><ClassForm c={c} /></div></details>
            </div>
          );
        })}
        <div className="box" key={list.length}>
          <h2>Yeni sınıf</h2>
          <ClassForm />
        </div>
      </div>
      <p className="muted">Özel kreş ve gündüz bakımevlerinde bir grupta 0-24 ay için en çok 10, 25-66 ay için en çok 20 çocuk olabilir (Yönetmelik m.42). Anaokulları için kendi mevzuatını kontrol et. Ücret değişikliği kayıtlı çocukların ücretini değiştirmez; onu çocuk kartından güncelle.</p>
    </>
  );
}
