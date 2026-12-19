import Link from "next/link";
import { requireClinic, SPECIES_ICON } from "@/lib/clinic";
import { DAYS, addDays, at, fdate, isDate, localDate, localTime, monday, today, tl } from "@/lib/util";
import { addAppointment } from "../actions";
import Flash from "../Flash";
import NewAppointment from "./NewAppointment";

export default async function Takvim({ searchParams }: { searchParams: Promise<{ m?: string; w?: string; d?: string; t?: string; p?: string }> }) {
  const sp = await searchParams;
  const { supabase, clinic } = await requireClinic();
  const t = today();
  const ws = monday(isDate(sp.w) ? sp.w : t);
  const [{ data: appts }, { data: clients }, { data: pets }, { data: services }] = await Promise.all([
    supabase.from("appointments").select("*").gte("starts_at", at(ws, "00:00")).lt("starts_at", at(addDays(ws, 7), "00:00")).order("starts_at"),
    supabase.from("clients").select("id,name").order("name"),
    supabase.from("pets").select("id,client_id,name,species").eq("deceased", false).order("name"),
    supabase.from("services").select("*").eq("active", true).order("lane").order("name"),
  ]);
  const nm = new Map((clients ?? []).map((c) => [c.id, c.name]));
  const pm = new Map((pets ?? []).map((p) => [p.id, `${SPECIES_ICON[p.species] ?? ""} ${p.name}`]));
  const petOpts = (pets ?? []).map((p) => ({ id: p.id, label: `${p.name} (${nm.get(p.client_id) ?? ""})` }));
  const here = `/app/takvim?w=${ws}`;
  const list = appts ?? [];
  const total = list.filter((a) => a.status !== "iptal" && a.status !== "gelmedi");
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{fdate(ws)} – {fdate(addDays(ws, 6))}</h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/takvim?w=${addDays(ws, -7)}`}>← Önceki</Link>
          <Link className="btn ghost" href="/app/takvim">Bu hafta</Link>
          <Link className="btn ghost" href={`/app/takvim?w=${addDays(ws, 7)}`}>Sonraki →</Link>
        </div>
      </div>
      <p className="muted" style={{ marginTop: -6 }}>{total.length} randevu · tahmini {tl(total.reduce((a, x) => a + Number(x.price), 0))}</p>
      <details className="add" open={!!sp.d || !!sp.p}>
        <summary className="btn">+ Yeni randevu</summary>
        <div className="box">
          <NewAppointment
            action={addAppointment}
            back={here}
            pets={petOpts}
            services={(services ?? []).map((s) => ({ id: s.id, name: s.name, minutes: s.minutes, price: Number(s.price), lane: s.lane }))}
            date={isDate(sp.d) ? sp.d : t}
            time={sp.t && /^\d\d:\d\d$/.test(sp.t) ? sp.t : ""}
            petId={sp.p ?? ""}
          />
        </div>
      </details>
      <div className="week">
        {DAYS.map((dn, i) => {
          const d = addDays(ws, i);
          const items = list.filter((a) => localDate(a.starts_at) === d);
          const off = !clinic.work_days.includes(i);
          return (
            <div key={d} className={"day" + (d === t ? " today" : "")}>
              <h3>{dn} <small>{fdate(d)}{off ? " · kapalı" : ""}</small></h3>
              {items.map((a) => (
                <Link key={a.id} href={`/app/randevu/${a.id}`} className={`appt ${a.status} ${a.lane}`}>
                  <b>{localTime(a.starts_at)}–{localTime(a.ends_at)} {pm.get(a.pet_id) ?? nm.get(a.client_id)}</b>
                  <span>{a.lane === "kuafor" ? "✂ " : ""}{a.title} · {nm.get(a.client_id)}{a.status === "talep" ? " · onay bekliyor" : a.status === "iptal" ? " · iptal" : a.status === "gelmedi" ? " · gelmedi" : ""}</span>
                </Link>
              ))}
              <Link href={`/app/takvim?w=${ws}&d=${d}`} className="muted" style={{ fontSize: 13 }}>+ ekle</Link>
            </div>
          );
        })}
      </div>
    </>
  );
}
