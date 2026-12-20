import Link from "next/link";
import { requireShop } from "@/lib/shop";
import { addDays, at, fdate, fdateY, localDate, tl, today } from "@/lib/util";
import { markReminded } from "./actions";
import Flash from "./Flash";
import { ApptLine, Plate, WaButton, WoTag, maintenanceText, reminderText, type Appt } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, shop } = await requireShop();
  const t = today();
  const soonLimit = addDays(t, 30);
  const [{ data: soon }, { data: pending }, { data: orders }, { data: pays }, { data: clients }, { data: vehicles }, { data: due }] = await Promise.all([
    supabase.from("appointments").select("*").gte("starts_at", at(t, "00:00")).lt("starts_at", at(addDays(t, 2), "00:00")).neq("status", "talep").order("starts_at"),
    supabase.from("appointments").select("*").eq("status", "talep").order("starts_at"),
    supabase.from("work_order_totals").select("id,client_id,vehicle_id,status,no,total,opened_at").neq("status", "iptal"),
    supabase.from("payments").select("client_id,amount,date"),
    supabase.from("clients").select("id,name,phone"),
    supabase.from("vehicles").select("id,plate,brand,model,client_id"),
    supabase.from("maintenance_due").select("*").not("next_date", "is", null).lte("next_date", soonLimit).order("next_date"),
  ]);
  const cl = new Map((clients ?? []).map((x) => [x.id, x]));
  const vh = new Map((vehicles ?? []).map((x) => [x.id, x]));
  const nm = (id: string) => cl.get(id)?.name ?? "Müşteri";
  const all = (soon ?? []) as Appt[];
  const todays = all.filter((a) => localDate(a.starts_at) === t);
  const tomorrow = all.filter((a) => localDate(a.starts_at) === addDays(t, 1) && a.status === "planli");
  const monthStart = t.slice(0, 8) + "01";
  const income = (pays ?? []).filter((p) => p.date >= monthStart).reduce((a, p) => a + Number(p.amount), 0);
  const bal = new Map<string, number>();
  (orders ?? []).forEach((o) => o.status === "teslim" && bal.set(o.client_id, (bal.get(o.client_id) || 0) + Number(o.total)));
  (pays ?? []).forEach((p) => bal.set(p.client_id, (bal.get(p.client_id) || 0) - Number(p.amount)));
  const debts = [...bal.entries()].filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]);
  const open = (orders ?? []).filter((o) => o.status !== "teslim").sort((a, b) => a.no - b.no);
  const remind = (due ?? []).filter((d) => !d.reminded_at && vh.has(d.vehicle_id));

  return (
    <>
      <Flash m={m} />
      <div className="kpis">
        <div className="kpi"><span>Bugünkü randevu</span><b>{todays.filter((a) => a.status !== "iptal").length}</b></div>
        <div className="kpi"><span>Atölyedeki araç</span><b>{open.length}</b></div>
        <div className="kpi"><span>Onay bekleyen talep</span><b>{pending?.length ?? 0}</b></div>
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(income)}</b></div>
        <div className="kpi"><span>Toplam alacak</span><b>{tl(debts.reduce((a, d) => a + d[1], 0))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Atölyede şu an</h2>
            <Link className="btn ghost" href="/app/is-emirleri?yeni=1">+ İş emri</Link>
          </div>
          {open.length ? (
            <ul className="list">
              {open.map((o) => {
                const v = vh.get(o.vehicle_id);
                return (
                  <li key={o.id}>
                    <span><Plate p={v?.plate} /> <Link href={`/app/is-emirleri/${o.id}`}>#{o.no} {v?.brand} {v?.model}</Link> <span className="muted">· {nm(o.client_id)}</span></span>
                    <span><WoTag status={o.status} /></span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">Açık iş emri yok.</p>}
        </div>
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Bugün · {fdate(t, true)}</h2>
            <Link className="btn ghost" href="/app/takvim">+ Randevu</Link>
          </div>
          {todays.length ? (
            <ul className="list">{todays.map((a) => <ApptLine key={a.id} a={a} name={nm(a.client_id)} back="/app" />)}</ul>
          ) : <p className="muted">Bugün randevu yok.</p>}
        </div>
        {(pending?.length ?? 0) > 0 && (
          <div className="box">
            <h2>Online randevu talepleri</h2>
            <ul className="list">
              {(pending as Appt[]).map((a) => (
                <ApptLine key={a.id} a={a} name={nm(a.client_id)} back="/app">
                  <span className="muted">{fdate(localDate(a.starts_at))}</span>
                </ApptLine>
              ))}
            </ul>
          </div>
        )}
        <div className="box">
          <h2>Bakımı yaklaşan araçlar</h2>
          {remind.length ? (
            <ul className="list">
              {remind.slice(0, 15).map((d) => {
                const v = vh.get(d.vehicle_id)!;
                const c = cl.get(d.client_id);
                const late = d.next_date < t;
                return (
                  <li key={d.order_id} style={{ flexWrap: "wrap" }}>
                    <span><Plate p={v.plate} id={v.id} /> <span className="muted">{c?.name} · </span>
                      <span style={{ color: late ? "var(--bad)" : undefined }}>{fdateY(d.next_date)}{d.next_km ? ` / ${Number(d.next_km).toLocaleString("tr-TR")} km` : ""}</span>
                    </span>
                    <span className="btns" style={{ alignItems: "center" }}>
                      <WaButton phone={c?.phone} text={maintenanceText(shop.name, c?.name ?? "", v.plate, d.next_date, d.next_km)} label="Hatırlat" />
                      <form action={markReminded} className="inline">
                        <input type="hidden" name="id" value={d.order_id} /><input type="hidden" name="back" value="/app" />
                        <button className="link">Gönderildi</button>
                      </form>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">Önümüzdeki 30 günde bakımı gelen araç yok. Bakım tarihleri iş emri teslim edilirken kaydedilir.</p>}
        </div>
        <div className="box">
          <h2>Yarın · randevu hatırlatması</h2>
          {tomorrow.length ? (
            <ul className="list">
              {tomorrow.map((a) => {
                const c = cl.get(a.client_id);
                return (
                  <li key={a.id}>
                    <span><Link href={`/app/randevu/${a.id}`}>{c?.name}</Link> <Plate p={a.plate} /> <span className="muted">· {a.title}</span></span>
                    <WaButton phone={c?.phone} text={reminderText(shop.name, c?.name ?? "", a)} label="Hatırlat" />
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">Yarın için planlı randevu yok.</p>}
        </div>
        <div className="box">
          <h2>Ödeme bekleyenler</h2>
          {debts.length ? (
            <ul className="list">
              {debts.slice(0, 10).map(([id, d]) => (
                <li key={id}><Link href={`/app/musteriler/${id}`}>{nm(id)}</Link><span className="tag r">{tl(d)}</span></li>
              ))}
            </ul>
          ) : <p className="muted">Bekleyen ödeme yok.</p>}
        </div>
      </div>
    </>
  );
}
