import Link from "next/link";
import { requireCenter, packageUsage, type Pkg } from "@/lib/center";
import { DAYS, addDays, at, fdate, isDate, localDate, localTime, monday, today, tl } from "@/lib/util";
import { addAppointment } from "../actions";
import Flash from "../Flash";
import NewAppointment from "./NewAppointment";

export default async function Takvim({ searchParams }: { searchParams: Promise<{ m?: string; w?: string; d?: string; t?: string; c?: string; oda?: string }> }) {
  const sp = await searchParams;
  const { supabase, center } = await requireCenter();
  const t = today();
  const ws = monday(isDate(sp.w) ? sp.w : t);
  const [{ data: appts }, { data: customers }, { data: services }, { data: rooms }, { data: pkgs }, { data: pkAppts }] = await Promise.all([
    supabase.from("appointments").select("*").gte("starts_at", at(ws, "00:00")).lt("starts_at", at(addDays(ws, 7), "00:00")).order("starts_at"),
    supabase.from("customers").select("id,name").order("name"),
    supabase.from("services").select("*").eq("active", true).order("name"),
    supabase.from("rooms").select("*").order("created_at"),
    supabase.from("packages").select("*"),
    supabase.from("appointments").select("package_id,status").not("package_id", "is", null),
  ]);
  const nm = new Map((customers ?? []).map((c) => [c.id, c.name]));
  const rm = new Map((rooms ?? []).map((r) => [r.id, r.name]));
  const room = (rooms ?? []).find((r) => r.id === sp.oda);
  const here = `/app/takvim?w=${ws}${room ? `&oda=${room.id}` : ""}`;
  const list = (appts ?? []).filter((a) => !room || a.room_id === room.id);
  const total = list.filter((a) => a.status !== "iptal" && a.status !== "gelmedi");
  const open = packageUsage((pkgs ?? []) as Pkg[], pkAppts ?? []).filter((p) => p.left - p.booked > 0);
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{fdate(ws)} – {fdate(addDays(ws, 6))}</h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/takvim?w=${addDays(ws, -7)}${room ? `&oda=${room.id}` : ""}`}>← Önceki</Link>
          <Link className="btn ghost" href="/app/takvim">Bu hafta</Link>
          <Link className="btn ghost" href={`/app/takvim?w=${addDays(ws, 7)}${room ? `&oda=${room.id}` : ""}`}>Sonraki →</Link>
        </div>
      </div>
      {(rooms?.length ?? 0) > 1 && (
        <div className="chips" aria-label="Oda / cihaz">
          <Link className={!room ? "on" : ""} href={`/app/takvim?w=${ws}`}>Tüm odalar</Link>
          {(rooms ?? []).filter((r) => r.active).map((r) => (
            <Link key={r.id} className={room?.id === r.id ? "on" : ""} href={`/app/takvim?w=${ws}&oda=${r.id}`}>{r.name}</Link>
          ))}
        </div>
      )}
      <p className="muted" style={{ marginTop: -6 }}>{total.length} randevu · tahmini {tl(total.reduce((a, x) => a + Number(x.price), 0))} (paket seansları hariç)</p>
      <details className="add" open={!!sp.d || !!sp.c}>
        <summary className="btn">+ Yeni randevu</summary>
        <div className="box">
          <NewAppointment
            action={addAppointment}
            back={here}
            customers={customers ?? []}
            services={(services ?? []).map((s) => ({ id: s.id, name: s.name, minutes: s.minutes, price: Number(s.price), room_id: s.room_id }))}
            rooms={(rooms ?? []).filter((r) => r.active).map((r) => ({ id: r.id, name: r.name }))}
            packages={open.map((p) => ({ id: p.id, customer_id: p.customer_id, service_id: p.service_id, name: p.name, left: p.left - p.booked }))}
            date={isDate(sp.d) ? sp.d : t}
            time={sp.t && /^\d\d:\d\d$/.test(sp.t) ? sp.t : ""}
            customerId={sp.c ?? ""}
            roomId={room?.id ?? ""}
          />
        </div>
      </details>
      <div className="week">
        {DAYS.map((dn, i) => {
          const d = addDays(ws, i);
          const items = list.filter((a) => localDate(a.starts_at) === d);
          const off = !center.work_days.includes(i);
          return (
            <div key={d} className={"day" + (d === t ? " today" : "")}>
              <h3>{dn} <small>{fdate(d)}{off ? " · kapalı" : ""}</small></h3>
              {items.map((a) => (
                <Link key={a.id} href={`/app/randevu/${a.id}`} className={`appt ${a.status}`}>
                  <b>{localTime(a.starts_at)}–{localTime(a.ends_at)} {nm.get(a.customer_id)}</b>
                  <span>{a.title}{a.status === "talep" ? " · onay bekliyor" : a.status === "iptal" ? " · iptal" : a.status === "gelmedi" ? " · gelmedi" : ""}</span>
                  {!room && (rooms?.length ?? 0) > 1 && <span className="room">{rm.get(a.room_id)}</span>}
                </Link>
              ))}
              <Link href={`${here}&d=${d}`} className="muted" style={{ fontSize: 13 }}>+ ekle</Link>
            </div>
          );
        })}
      </div>
    </>
  );
}
