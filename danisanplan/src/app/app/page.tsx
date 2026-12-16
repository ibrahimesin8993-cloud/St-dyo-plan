import Link from "next/link";
import { requireClinic } from "@/lib/clinic";
import { addDays, at, fdate, localDate, tl, today } from "@/lib/util";
import Flash from "./Flash";
import { ApptLine, WaButton, reminderText, type Appt } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, clinic } = await requireClinic();
  const t = today();
  const [{ data: soon }, { data: pending }, { data: done }, { data: pays }, { data: clients }] = await Promise.all([
    supabase.from("appointments").select("*").gte("starts_at", at(t, "00:00")).lt("starts_at", at(addDays(t, 2), "00:00")).neq("status", "talep").order("starts_at"),
    supabase.from("appointments").select("*").eq("status", "talep").order("starts_at"),
    supabase.from("appointments").select("client_id,price,status,starts_at").in("status", ["geldi", "gelmedi"]),
    supabase.from("payments").select("client_id,amount,date"),
    supabase.from("clients").select("id,name,phone"),
  ]);
  const cl = new Map((clients ?? []).map((x) => [x.id, x]));
  const nm = (id: string) => cl.get(id)?.name ?? "Danışan";
  const all = (soon ?? []) as Appt[];
  const todays = all.filter((a) => a.starts_at < at(addDays(t, 1), "00:00"));
  const tomorrow = all.filter((a) => a.starts_at >= at(addDays(t, 1), "00:00") && a.status === "planli");
  const monthStart = t.slice(0, 8) + "01";
  const income = (pays ?? []).filter((p) => p.date >= monthStart).reduce((a, p) => a + Number(p.amount), 0);
  const bal = new Map<string, number>();
  (done ?? []).forEach((a) => a.status === "geldi" && bal.set(a.client_id, (bal.get(a.client_id) || 0) + Number(a.price)));
  (pays ?? []).forEach((p) => bal.set(p.client_id, (bal.get(p.client_id) || 0) - Number(p.amount)));
  const debts = [...bal.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const last30 = (done ?? []).filter((a) => a.starts_at >= at(addDays(t, -30), "00:00"));
  const noShow = last30.length ? Math.round((last30.filter((a) => a.status === "gelmedi").length / last30.length) * 100) : 0;

  return (
    <>
      <Flash m={m} />
      <div className="kpis">
        <div className="kpi"><span>Bugünkü randevu</span><b>{todays.filter((a) => a.status !== "iptal").length}</b></div>
        <div className="kpi"><span>Onay bekleyen talep</span><b>{pending?.length ?? 0}</b></div>
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(income)}</b></div>
        <div className="kpi"><span>Toplam alacak</span><b>{tl(debts.reduce((a, d) => a + d[1], 0))}</b></div>
        <div className="kpi"><span>Gelmeme oranı (30 gün)</span><b>%{noShow}</b></div>
      </div>
      <div className="grid2">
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
          <h2>Yarın · hatırlatma gönder</h2>
          {tomorrow.length ? (
            <ul className="list">
              {tomorrow.map((a) => {
                const c = cl.get(a.client_id);
                return (
                  <li key={a.id}>
                    <span><Link href={`/app/randevu/${a.id}`}>{c?.name}</Link> <span className="muted">· {a.title}</span></span>
                    <WaButton phone={c?.phone} text={reminderText(clinic.name, c?.name ?? "", a)} label="Hatırlat" />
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
                <li key={id}><Link href={`/app/danisanlar/${id}`}>{nm(id)}</Link><span className="tag r">{tl(d)}</span></li>
              ))}
            </ul>
          ) : <p className="muted">Bekleyen ödeme yok.</p>}
        </div>
      </div>
    </>
  );
}
