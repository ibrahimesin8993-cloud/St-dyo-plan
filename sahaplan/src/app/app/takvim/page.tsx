import Link from "next/link";
import { requireVenue } from "@/lib/venue";
import { SHORT_DAYS, addDays, at, fdate, hourLabel, isDate, localTime, today, tl, weekday } from "@/lib/util";
import { addBooking } from "../actions";
import Flash from "../Flash";
import NewBooking from "./NewBooking";
import { who } from "../parts";

export default async function Takvim({ searchParams }: { searchParams: Promise<{ m?: string; d?: string; t?: string; f?: string; c?: string; yeni?: string }> }) {
  const sp = await searchParams;
  const { supabase, venue } = await requireVenue();
  const t = today();
  const d = isDate(sp.d) ? sp.d : t;
  const [{ data: bookings }, { data: customers }, { data: fields }] = await Promise.all([
    supabase.from("bookings").select("*").lt("starts_at", at(addDays(d, 1), "00:00")).gt("ends_at", at(d, "00:00")).order("starts_at"),
    supabase.from("customers").select("id,name,team").order("name"),
    supabase.from("fields").select("*").eq("active", true).order("sort").order("name"),
  ]);
  const cl = new Map((customers ?? []).map((c) => [c.id, c]));
  const here = `/app/takvim?d=${d}`;
  const list = bookings ?? [];
  const live = list.filter((b) => b.status !== "iptal" && b.status !== "gelmedi");
  const hours: number[] = [];
  for (let h = venue.open_from; h < venue.open_to; h++) hours.push(h);
  const closed = !venue.open_days.includes(weekday(d));
  const open = !!(sp.yeni || sp.f || sp.c);
  const F = fields ?? [];
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{fdate(d, true)}{closed && <span className="muted" style={{ fontSize: 16 }}> · kapalı gün</span>}</h1>
        <div className="btns">
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(d, -1)}`}>← Önceki gün</Link>
          <Link className="btn ghost" href="/app/takvim">Bugün</Link>
          <Link className="btn ghost" href={`/app/takvim?d=${addDays(d, 1)}`}>Sonraki gün →</Link>
        </div>
      </div>
      <div className="chips">
        {[...Array(7)].map((_, i) => {
          const x = addDays(t, i);
          return <Link key={x} className={x === d ? "on" : ""} href={`/app/takvim?d=${x}`}>{SHORT_DAYS[weekday(x)]} {fdate(x)}</Link>;
        })}
      </div>
      <p className="muted" style={{ marginTop: -4 }}>{live.length} rezervasyon · tahmini {tl(live.reduce((a, x) => a + Number(x.price), 0))}</p>
      {!F.length ? (
        <div className="note">Takvimi kullanmak için önce <Link href="/app/sahalar">saha ekle</Link>.</div>
      ) : (
        <>
          <details className="add" open={open}>
            <summary className="btn">+ Yeni rezervasyon</summary>
            <div className="box">
              <NewBooking
                action={addBooking}
                back={here}
                customers={(customers ?? []).map((c) => ({ id: c.id, label: who(c) }))}
                fields={F.map((f) => ({ id: f.id, name: f.name, slot_minutes: f.slot_minutes, price: Number(f.price), peak_price: f.peak_price == null ? null : Number(f.peak_price), peak_from: f.peak_from }))}
                date={d}
                time={sp.t && /^\d\d:\d\d$/.test(sp.t) ? sp.t : hourLabel(venue.open_from)}
                fieldId={sp.f ?? ""}
                customerId={sp.c ?? ""}
                deposit={0}
              />
            </div>
          </details>
          <div className="box scroll" style={{ padding: 0 }}>
            <table className="grid-day">
              <thead><tr><th style={{ width: 70 }}>Saat</th>{F.map((f) => <th key={f.id}>{f.name}</th>)}</tr></thead>
              <tbody>
                {hours.map((h) => {
                  const hs = new Date(at(d, hourLabel(h))).getTime(), he = hs + 3600_000;
                  return (
                    <tr key={h}>
                      <th>{hourLabel(h)}</th>
                      {F.map((f) => {
                        const inCell = list.filter((b) => b.field_id === f.id && new Date(b.starts_at).getTime() < he && new Date(b.ends_at).getTime() > hs);
                        const starts = inCell.filter((b) => new Date(b.starts_at).getTime() >= hs || (h === venue.open_from && new Date(b.starts_at).getTime() < hs));
                        const cont = inCell.some((b) => new Date(b.starts_at).getTime() < hs && b.status !== "iptal" && b.status !== "gelmedi");
                        const busy = inCell.some((b) => b.status !== "iptal" && b.status !== "gelmedi");
                        return (
                          <td key={f.id}>
                            {starts.map((b) => (
                              <Link key={b.id} href={`/app/rezervasyon/${b.id}`} className={`appt ${b.status}`}>
                                <b>{localTime(b.starts_at)}–{localTime(b.ends_at)} {who(cl.get(b.customer_id))}</b>
                                <span>{tl(b.price)}{b.subscription_id ? " · abonman" : ""}{b.status === "talep" ? " · kapora bekleniyor" : b.status === "iptal" ? " · iptal" : b.status === "gelmedi" ? " · gelmedi" : ""}</span>
                              </Link>
                            ))}
                            {cont && !starts.length && <span className="muted">↑ devam</span>}
                            {!busy && !closed && <Link className="free" href={`/app/takvim?d=${d}&f=${f.id}&t=${hourLabel(h)}`}>+ boş</Link>}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
