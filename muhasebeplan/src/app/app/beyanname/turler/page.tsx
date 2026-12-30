import Link from "next/link";
import { requireOffice, type DutyType } from "@/lib/office";
import { EVERY } from "@/lib/util";
import { saveDutyType } from "../../actions";
import Flash from "../../Flash";

const rule = (t: DutyType) => `${EVERY[t.period]}, dönem bitince ${t.due_offset}. ayın ${t.due_day}. günü${t.last_offset === 0 ? "; yılın son dönemi verilmez" : t.last_offset && t.last_offset !== t.due_offset ? `; yılın son döneminde ${t.last_offset}. ay` : ""}`;
function Form({ t, owner }: { t?: DutyType; owner: boolean }) {
  return (
    <form action={saveDutyType} key={JSON.stringify(t)}>
      <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
        {t && <input type="hidden" name="id" value={t.id} />}
        <div className="fields">
          <label>Ad<input name="name" required minLength={2} maxLength={60} defaultValue={t?.name} /></label>
          <label>Sıklık<select name="period" defaultValue={t?.period ?? "aylik"}>{Object.entries(EVERY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Ayın kaçı<input type="number" name="due_day" min={1} max={31} required defaultValue={t?.due_day ?? 28} /></label>
          <label>Dönemden kaç ay sonra<input type="number" name="due_offset" min={1} max={12} required defaultValue={t?.due_offset ?? 1} /></label>
          <label>Aralık&apos;ta biten dönem farklıysa (0 = verilmez)<input type="number" name="last_offset" min={0} max={12} defaultValue={t?.last_offset ?? ""} /></label>
          <label>Kim verir<select name="who" defaultValue={t?.who ?? "hepsi"}><option value="hepsi">Hepsi</option><option value="gercek">Şahıs</option><option value="tuzel">Şirket</option></select></label>
        </div>
        <label className="check"><input type="checkbox" name="suggest" defaultChecked={t?.suggest ?? false} /><span>Yeni müvekkilde işaretli gelsin</span></label>
        {t && <label className="check"><input type="checkbox" name="active" defaultChecked={t.active} /><span>Kullanılıyor</span></label>}
        <button className={t ? "ghost" : ""}>{t ? "Kaydet" : "Türü ekle"}</button>
      </fieldset>
    </form>
  );
}
export default async function Turler({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams, { supabase, owner } = await requireOffice();
  const { data } = await supabase.from("duty_types").select("*").order("sort").order("name"), list = (data ?? []) as DutyType[];
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/beyanname">← Beyannameler</Link></p>
      <h1 style={{ marginBottom: 8 }}>Beyanname türleri</h1>
      <p className="muted">Günler GİB 2027 vergi takvimine göre hazırlandı. Kanun ya da tebliğ değişirse burada değiştir; bekleyen beyannamelerin son günü yeniden hesaplanır.</p>
      <div className="box">
        {list.map((t) => <details className="line" key={t.id}><summary><b>{t.name}</b> <span className="muted">{rule(t)}</span> {!t.active && <span className="tag">kapalı</span>}</summary><div style={{ paddingTop: 12 }}><Form t={t} owner={owner} /></div></details>)}
        {!list.length && <p className="muted">Henüz tür yok.</p>}
      </div>
      {owner && <div className="box"><h2>Yeni tür</h2><Form owner /></div>}
    </>
  );
}
