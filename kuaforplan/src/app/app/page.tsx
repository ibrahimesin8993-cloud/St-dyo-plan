import Link from "next/link";
import { requireSalon } from "@/lib/salon";
import { addDays, at, fdate, localDate, tl, today } from "@/lib/util";
import Flash from "./Flash";
import { ApptLine, WaButton, reminderText, type Appt } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, salon } = await requireSalon();
  const t = today();
  const [{ data: soon }, { data: pending }, { data: done }, { data: pays }, { data: customers }, { data: staff }] = await Promise.all([
    supabase.from("appointments").select("*").gte("starts_at", at(t, "00:00")).lt("starts_at", at(addDays(t, 2), "00:00")).neq("status", "talep").order("starts_at"),
    supabase.from("appointments").select("*").eq("status", "talep").order("starts_at"),
    supabase.from("appointments").select("customer_id,price,status,starts_at").in("status", ["geldi", "gelmedi"]),
    supabase.from("payments").select("customer_id,amount,date"),
    supabase.from("customers").select("id,name,phone,birth_date"),
    supabase.from("staff").select("id,name"),
  ]);
  const cl = new Map((customers ?? []).map((x) => [x.id, x]));
  const st = new Map((staff ?? []).map((x) => [x.id, x.name as string]));
  const nm = (id: string) => cl.get(id)?.name ?? "Müşteri";
  const all = (soon ?? []) as Appt[];
  const todays = all.filter((a) => localDate(a.starts_at) === t);
  const tomorrow = all.filter((a) => localDate(a.starts_at) === addDays(t, 1) && a.status === "planli");
  const monthStart = t.slice(0, 8) + "01";
  const income = (pays ?? []).filter((p) => p.date >= monthStart).reduce((a, p) => a + Number(p.amount), 0);
  const bal = new Map<string, number>();
  (done ?? []).forEach((a) => a.status === "geldi" && bal.set(a.customer_id, (bal.get(a.customer_id) || 0) + Number(a.price)));
  (pays ?? []).forEach((p) => bal.set(p.customer_id, (bal.get(p.customer_id) || 0) - Number(p.amount)));
  const debts = [...bal.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const todayRevenue = todays.filter((a) => a.status === "geldi").reduce((s, a) => s + Number(a.price), 0);
  const birthdays = (customers ?? []).filter((c) => c.birth_date && c.birth_date.slice(5, 10) === t.slice(5, 10));

  return (
    <>
      <Flash m={m} />
      <div className="kpis">
        <div className="kpi"><span>Bugünkü randevu</span><b>{todays.filter((a) => a.status !== "iptal").length}</b></div>
        <div className="kpi"><span>Onay bekleyen talep</span><b>{pending?.length ?? 0}</b></div>
        <div className="kpi"><span>Bugünkü ciro</span><b>{tl(todayRevenue)}</b></div>
        <div className="kpi"><span>Bu ay kasa</span><b>{tl(income)}</b></div>
        <div className="kpi"><span>Veresiye toplamı</span><b>{tl(debts.reduce((a, d) => a + d[1], 0))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Bugün · {fdate(t, true)}</h2>
            <Link className="btn ghost" href="/app/takvim">Takvim</Link>
          </div>
          {todays.length ? (
            <ul className="list">{todays.map((a) => <ApptLine key={a.id} a={a} name={nm(a.customer_id)} staff={st.get(a.staff_id)} back="/app" />)}</ul>
          ) : <p className="muted">Bugün randevu yok.</p>}
        </div>
        {(pending?.length ?? 0) > 0 && (
          <div className="box">
            <h2>Online randevu talepleri</h2>
            <ul className="list">
              {(pending as Appt[]).map((a) => (
                <ApptLine key={a.id} a={a} name={nm(a.customer_id)} staff={st.get(a.staff_id)} back="/app">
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
                const c = cl.get(a.customer_id);
                return (
                  <li key={a.id}>
                    <span><Link href={`/app/randevu/${a.id}`}>{c?.name}</Link> <span className="muted">· {a.title} · {st.get(a.staff_id)}</span></span>
                    <WaButton phone={c?.phone} text={reminderText(salon.name, c?.name ?? "", a, st.get(a.staff_id))} label="Hatırlat" />
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">Yarın için planlı randevu yok.</p>}
        </div>
        <div className="box">
          <h2>Veresiye</h2>
          {debts.length ? (
            <ul className="list">
              {debts.slice(0, 10).map(([id, d]) => (
                <li key={id}><Link href={`/app/musteriler/${id}`}>{nm(id)}</Link><span className="tag r">{tl(d)}</span></li>
              ))}
            </ul>
          ) : <p className="muted">Bekleyen ödeme yok.</p>}
        </div>
        {birthdays.length > 0 && (
          <div className="box">
            <h2>Bugün doğum günü olanlar</h2>
            <ul className="list">
              {birthdays.map((c) => (
                <li key={c.id}>
                  <Link href={`/app/musteriler/${c.id}`}>{c.name}</Link>
                  <WaButton phone={c.phone} text={`İyi ki doğdun ${c.name.split(" ")[0]}! ${salon.name} olarak yeni yaşının güzellikler getirmesini dileriz.`} label="Kutla" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
