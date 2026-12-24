import Link from "next/link";
import { requireSalon, type Staff } from "@/lib/salon";
import { DAYS, addDays, at, fdate, isDate, localTime, today, tl, weekday } from "@/lib/util";
import { addAppointment } from "../actions";
import Flash from "../Flash";
import NewAppointment from "./NewAppointment";

/** Günlük takvim: her personel ayrı sütunda */
export default async function Takvim({ searchParams }: { searchParams: Promise<{ m?: string; d?: string; t?: string; c?: string; s?: string; yeni?: string }> }) {
  const sp = await searchParams;
  const { supabase, salon } = await requireSalon();
  const t = today();
  const day = isDate(sp.d) ? sp.d : t;
  const [{ data: appts }, { data: customers }, { data: services }, { data: staffRows }] = await Promise.all([
    supabase.from("appointments").select("*").gte("starts_at", at(day, "00:00")).lt("starts_at", at(addDays(day, 1), "00:00")).order("starts_at"),
    supabase.from("customers").select("id,name").order("name"),
    supabase.from("services").select("*").eq("active", true).order("name"),
    supabase.from("staff").select("*").order("created_at"),
  ]);
  const staff = (staffRows ?? []) as Staff[];
  const nm = new Map((customers ?? []).map((c) => [c.id, c.name]));
  const list = appts ?? [];
  const wd = weekday(day);
  const shown = staff.filter((p) => p.active || list.some((a) => a.staff_id === p.id));
  const here = `/app/takvim?d=${day}`;
  const counted = list.filter((a) => a.status !== "iptal" && a.status !== "gelmedi");
  const closed = !salon.work_days.includes(wd);
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{DAYS[wd]}, {fdate(day)}{closed ? <span className="muted"> · salon kapalı</span> : null}</h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(day, -1)}`}>← Önceki gün</Link>
          <Link className="btn ghost" href="/app/takvim">Bugün</Link>
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(day, 1)}`}>Sonraki gün →</Link>
          <form style={{ display: "flex", gap: 6 }}><input type="date" name="d" defaultValue={day} style={{ width: 160 }} /><button className="ghost">Git</button></form>
        </div>
      </div>
      <p className="muted" style={{ marginTop: -6 }}>{counted.length} randevu · tahmini {tl(counted.reduce((a, x) => a + Number(x.price), 0))}</p>
      <details className="add" open={!!sp.yeni || !!sp.c}>
        <summary className="btn">+ Yeni randevu</summary>
        <div className="box">
          <NewAppointment
            action={addAppointment}
            back={here}
            customers={customers ?? []}
            staff={staff.filter((p) => p.active).map((p) => ({ id: p.id, name: p.name }))}
            services={(services ?? []).map((s) => ({ id: s.id, name: s.name, minutes: s.minutes, price: Number(s.price) }))}
            date={day}
            time={sp.t && /^\d\d:\d\d$/.test(sp.t) ? sp.t : ""}
            customerId={sp.c ?? ""}
            staffId={sp.s ?? ""}
            loyalty={salon.loyalty_every > 0}
          />
        </div>
      </details>
      <div className="cols">
        {shown.map((p) => {
          const items = list.filter((a) => a.staff_id === p.id);
          const off = !p.work_days.includes(wd);
          return (
            <div key={p.id} className="day">
              <h3>{p.name} <small>{off ? "izinli" : `${items.filter((a) => a.status !== "iptal").length} randevu`}</small></h3>
              {items.map((a) => (
                <Link key={a.id} href={`/app/randevu/${a.id}`} className={`appt ${a.status}`}>
                  <b>{localTime(a.starts_at)}–{localTime(a.ends_at)} {nm.get(a.customer_id)}</b>
                  <span>{a.title}{a.reward ? " · hediye" : ""}{a.status === "talep" ? " · onay bekliyor" : a.status === "iptal" ? " · iptal" : a.status === "gelmedi" ? " · gelmedi" : ""}</span>
                </Link>
              ))}
              <Link href={`/app/takvim?d=${day}&s=${p.id}&yeni=1`} className="free">+ {p.name} için randevu</Link>
            </div>
          );
        })}
        {!shown.length && <p className="muted">Önce <Link href="/app/personel">personel ekle</Link>.</p>}
      </div>
    </>
  );
}
