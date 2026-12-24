import { requireAdmin, type Agent } from "@/lib/office";
import { saveAgent } from "../actions";
import Flash from "../Flash";

function AgentForm({ a, rate }: { a?: Agent; rate?: number }) {
  return (
    <form action={saveAgent}>
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="fields">
        <label>Ad soyad<input name="name" required minLength={2} maxLength={80} defaultValue={a?.name} /></label>
        <label>Telefon (müşteriye görünür)<input name="phone" type="tel" maxLength={30} defaultValue={a?.phone ?? ""} /></label>
        <label>Hizmet bedelinden payı (%)<input name="rate" type="number" min={0} max={100} step="0.01" required defaultValue={a ? rate ?? 0 : 50} /></label>
      </div>
      {a && <label className="check"><input type="checkbox" name="active" defaultChecked={a.active} /><span>Çalışıyor</span></label>}
      <button className={a ? "ghost" : ""}>{a ? "Kaydet" : "Danışman ekle"}</button>
    </form>
  );
}

export default async function Danismanlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase } = await requireAdmin();
  const [{ data }, { data: rs }, { data: ls }, { data: cs }] = await Promise.all([
    supabase.from("agents").select("*").order("active", { ascending: false }).order("created_at"),
    supabase.from("agent_rates").select("agent_id,rate"),
    supabase.from("listings").select("agent_id").eq("status", "aktif"),
    supabase.from("customers").select("agent_id"),
  ]);
  const rate = new Map((rs ?? []).map((r) => [r.agent_id, Number(r.rate)]));
  const n = (rows: { agent_id: string | null }[] | null, id: string) => (rows ?? []).filter((r) => r.agent_id === id).length;
  const list = (data ?? []) as Agent[];
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 26, marginBottom: 14 }}>Danışmanlar</h1>
      <div className="grid2">
        {list.map((a) => (
          <div className="box" key={a.id + JSON.stringify(a) + rate.get(a.id)}>
            <h2>{a.name} {!a.active && <span className="tag r">ayrıldı</span>}</h2>
            <p className="muted">{n(ls, a.id)} aktif portföy · {n(cs, a.id)} müşteri</p>
            <AgentForm a={a} rate={rate.get(a.id)} />
          </div>
        ))}
        <div className="box" key={list.length}><h2>Yeni danışman</h2><AgentForm /></div>
      </div>
      <p className="muted">Pay oranını yalnızca yönetim görür; danışmanlar birbirinin oranını göremez. Oran değişikliği eski işlemleri etkilemez.</p>
    </>
  );
}
