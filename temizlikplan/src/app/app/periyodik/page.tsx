import Link from "next/link";
import { requireFirm, type Address, type Plan, type Team } from "@/lib/firm";
import { EVERY, SHORT_DAYS, fdate, localDate, rule, tl, today } from "@/lib/util";
import { stopPlan, updatePlan } from "../actions";
import Flash from "../Flash";

export default async function Periyodik({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, firm } = await requireFirm();
  await supabase.rpc("fill_plans", { p_firm: firm.id });
  const now = new Date().toISOString();
  const [{ data: ps }, { data: cs }, { data: as }, { data: ts }, { data: js }] = await Promise.all([
    supabase.from("plans").select("*").order("created_at", { ascending: false }),
    supabase.from("customers").select("id,name"),
    supabase.from("addresses").select("*"),
    supabase.from("teams").select("*").order("sort").order("name"),
    supabase.from("jobs").select("plan_id,starts_at,team_id").not("plan_id", "is", null).eq("status", "planli").gt("starts_at", now).order("starts_at"),
  ]);
  const t = today(), all = (ps ?? []) as Plan[], live = (p: Plan) => p.active && (!p.ends_on || p.ends_on >= t), teams = (ts ?? []) as Team[], addresses = (as ?? []) as Address[];
  const name = new Map((cs ?? []).map((c) => [c.id, c.name]));
  const monthly = all.filter(live).reduce((a, p) => a + (Number(p.price) * p.weekdays.length * 52) / 12 / p.every_weeks, 0);
  const row = (p: Plan) => {
    const mine = (js ?? []).filter((j) => j.plan_id === p.id), a = addresses.find((x) => x.id === p.address_id), team = teams.find((x) => x.id === p.team_id);
    return (
      <details key={p.id + JSON.stringify(p)} className="line">
        <summary>
          <b>{name.get(p.customer_id)}</b> <span className="muted">{[a?.label, a?.district].filter(Boolean).join(", ")} · {p.title} · {rule(p)} · {team?.name ?? "ekip yok"} · {tl(p.price)}{live(p) && mine[0] && ` · sıradaki ${fdate(localDate(mine[0].starts_at))}`}</span>{" "}
          {!live(p) ? <span className="tag r">durduruldu</span> : p.team_id && mine.some((j) => !j.team_id) && <span className="tag w">{mine.filter((j) => !j.team_id).length} gün ekipsiz</span>}
        </summary>
        <form action={updatePlan} style={{ marginTop: 12 }}>
          <input type="hidden" name="id" value={p.id} />
          <fieldset className="pick"><legend>Günler</legend>{SHORT_DAYS.map((d, i) => <label key={d}><input type="checkbox" name="weekday" value={i + 1} defaultChecked={p.weekdays.includes(i + 1)} />{d}</label>)}</fieldset>
          <div className="fields">
            <label>Tekrar<select name="every" defaultValue={p.every_weeks}>{Object.entries(EVERY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Saat<input type="time" name="time" required defaultValue={p.time.slice(0, 5)} /></label>
            <label>Süre (saat)<input type="number" name="minutes" min={0.25} max={12} step="any" required defaultValue={p.minutes / 60} /></label>
            <label>Ekip<select name="team_id" defaultValue={p.team_id ?? ""}><option value="">Ekip yok</option>{teams.filter((x) => x.active || x.id === p.team_id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label>Her gidiş tutarı (₺)<input type="number" name="price" min={0} step="0.01" required defaultValue={Number(p.price)} /></label>
            <label>İşin adı<input name="title" required maxLength={100} defaultValue={p.title} /></label>
            <label>Adres<select name="address_id" defaultValue={p.address_id}>{addresses.filter((x) => x.customer_id === p.customer_id && (x.active || x.id === p.address_id)).map((x) => <option key={x.id} value={x.id}>{x.label}{x.district && `, ${x.district}`}</option>)}</select></label>
            <label>Başlangıç<input type="date" name="starts_on" required defaultValue={p.starts_on} /></label>
            <label>Bitiş (boş = süresiz)<input type="date" name="ends_on" defaultValue={p.ends_on ?? ""} /></label>
            <label>Not (ekip görür)<input name="note" maxLength={300} defaultValue={p.note ?? ""} /></label>
          </div>
          <div className="btns">
            <button>{live(p) ? "Kaydet ve sonraki işleri güncelle" : "Yeniden başlat"}</button>
            <Link className="btn link" href={`/app/musteriler/${p.customer_id}`}>Müşteri kartı</Link>
          </div>
        </form>
        {live(p) && <form action={stopPlan}><input type="hidden" name="id" value={p.id} /><button className="danger">Periyodik işi durdur</button></form>}
      </details>
    );
  };
  const on = all.filter(live), off = all.filter((p) => !live(p));
  return (
    <>
      <Flash m={m} />
      <div className="row"><h1>Periyodik işler <span className="muted">{on.length} iş, ayda yaklaşık {tl(monthly)}</span></h1><Link className="btn" href="/app/yeni?tekrar=1">+ Periyodik iş</Link></div>
      <p className="muted">Önümüzdeki 8 haftanın işleri kendiliğinden takvime yazılır. Değişiklik bundan sonraki işleri yeniler; elle başka güne aldığın, iptal ettiğin ya da ödemesi alınmış günlere dokunmaz.</p>
      <div className="box">{on.map(row)}{!on.length && <p className="muted">Henüz periyodik iş yok. Her salı temizlenen evi, hafta içi her gün gidilen ofisi bir kez yaz, takvim kendisi dolsun.</p>}</div>
      {off.length > 0 && <div className="box"><h2>Durdurulanlar</h2>{off.map(row)}</div>}
    </>
  );
}
