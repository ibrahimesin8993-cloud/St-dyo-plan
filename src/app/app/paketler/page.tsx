import { requireStudio } from "@/lib/studio";
import { tl } from "@/lib/util";
import { addPlan, archivePlan } from "../actions";
import Flash from "../Flash";

export default async function Paketler({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase } = await requireStudio();
  const [{ data: plans }, { data: sold }] = await Promise.all([
    supabase.from("plans").select("*").eq("active", true).order("price"),
    supabase.from("memberships").select("plan_id"),
  ]);
  return (
    <>
      <Flash m={m} />
      <p className="muted">Üyelere satacağın ders paketlerini burada tanımla.</p>
      <details className="add">
        <summary className="btn">+ Paket ekle</summary>
        <div className="box">
          <form action={addPlan} className="grid">
            <label>Paket adı<input name="name" required placeholder="8 ders reformer" /></label>
            <label>Ders hakkı<input name="credits" type="number" min={1} required defaultValue={8} /></label>
            <label>Geçerlilik (gün)<input name="days" type="number" min={1} required defaultValue={30} /></label>
            <label>Fiyat (₺)<input name="price" type="number" min={0} required /></label>
            <button>Kaydet</button>
          </form>
        </div>
      </details>
      <div className="kpis">
        {(plans ?? []).map((p) => (
          <div className="kpi" key={p.id}>
            <span>{p.name}</span><b>{tl(p.price)}</b>
            <span>{p.credits} ders · {p.days} gün geçerli · {(sold ?? []).filter((s) => s.plan_id === p.id).length} satış</span>
            <form action={archivePlan}><input type="hidden" name="id" value={p.id} /><button className="danger">Satıştan kaldır</button></form>
          </div>
        ))}
      </div>
      {!plans?.length && <p className="muted">Henüz paket yok.</p>}
    </>
  );
}
