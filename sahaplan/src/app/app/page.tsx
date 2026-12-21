import Link from "next/link";
import { requireVenue } from "@/lib/venue";
import { addDays, at, fdate, localDate, localTime, tl, today } from "@/lib/util";
import Flash from "./Flash";
import { BookingLine, WaButton, depositText, reminderText, who, type Booking } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, venue } = await requireVenue();
  const t = today();
  const [{ data: soon }, { data: pending }, { data: done }, { data: pays }, { data: customers }, { data: fields }, { data: bals }] = await Promise.all([
    supabase.from("bookings").select("*").gte("starts_at", at(t, "00:00")).lt("starts_at", at(addDays(t, 2), "00:00")).neq("status", "talep").order("starts_at"),
    supabase.from("bookings").select("*").eq("status", "talep").order("starts_at"),
    supabase.from("bookings").select("status").in("status", ["geldi", "gelmedi"]).gte("starts_at", at(addDays(t, -30), "00:00")),
    supabase.from("payments").select("amount,kind").gte("date", t.slice(0, 8) + "01"),
    supabase.from("customers").select("id,name,team,phone"),
    supabase.from("fields").select("id,name").eq("active", true).order("sort").order("name"),
    supabase.from("customer_balance").select("customer_id,balance").gt("balance", 0).order("balance", { ascending: false }),
  ]);
  const cl = new Map((customers ?? []).map((x) => [x.id, x]));
  const fn = new Map((fields ?? []).map((x) => [x.id, x.name]));
  const all = (soon ?? []) as Booking[];
  const tomorrowStart = new Date(at(addDays(t, 1), "00:00")).getTime();
  const todays = all.filter((b) => new Date(b.starts_at).getTime() < tomorrowStart);
  const tomorrow = all.filter((b) => new Date(b.starts_at).getTime() >= tomorrowStart && b.status === "planli");
  const live = todays.filter((b) => b.status !== "iptal" && b.status !== "gelmedi");
  const bookedH = live.reduce((a, b) => a + (new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 3600_000, 0);
  const capH = (fields?.length ?? 0) * (venue.open_to - venue.open_from);
  const income = (pays ?? []).reduce((a, p) => a + Number(p.amount), 0);
  const debts = bals ?? [];
  const noShow = done?.length ? Math.round((done.filter((a) => a.status === "gelmedi").length / done.length) * 100) : 0;

  return (
    <>
      <Flash m={m} />
      <div className="kpis">
        <div className="kpi"><span>Bugün doluluk</span><b>%{capH ? Math.round((bookedH / capH) * 100) : 0}</b><span>{bookedH.toLocaleString("tr-TR")} / {capH} saat</span></div>
        <div className="kpi"><span>Kapora bekleyen talep</span><b>{pending?.length ?? 0}</b></div>
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(income)}</b></div>
        <div className="kpi"><span>Toplam alacak</span><b>{tl(debts.reduce((a, d) => a + Number(d.balance), 0))}</b></div>
        <div className="kpi"><span>Gelmeme oranı (30 gün)</span><b>%{noShow}</b></div>
      </div>
      {!fields?.length && <div className="note">Önce <Link href="/app/sahalar">Sahalar</Link> sayfasından sahalarını ekle.</div>}
      <div className="grid2">
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Bugün · {fdate(t, true)}</h2>
            <Link className="btn ghost" href="/app/takvim">Takvim</Link>
          </div>
          {todays.length ? (
            <ul className="list">{todays.map((b) => <BookingLine key={b.id} b={b} name={who(cl.get(b.customer_id))} field={fn.get(b.field_id)} back="/app" />)}</ul>
          ) : <p className="muted">Bugün rezervasyon yok.</p>}
        </div>
        {(pending?.length ?? 0) > 0 && (
          <div className="box">
            <h2>Online talepler · kapora bekleniyor</h2>
            <ul className="list">
              {(pending as Booking[]).map((b) => {
                const c = cl.get(b.customer_id);
                return (
                  <BookingLine key={b.id} b={b} name={who(c)} field={fn.get(b.field_id)} back="/app">
                    <span className="muted">{fdate(localDate(b.starts_at))}</span>
                    {Number(b.deposit) > 0 && <WaButton phone={c?.phone} text={depositText(venue.name, c?.name ?? "", b, venue.deposit_note)} label="Kapora iste" />}
                  </BookingLine>
                );
              })}
            </ul>
          </div>
        )}
        <div className="box">
          <h2>Yarın · hatırlatma gönder</h2>
          {tomorrow.length ? (
            <ul className="list">
              {tomorrow.map((b) => {
                const c = cl.get(b.customer_id);
                return (
                  <li key={b.id}>
                    <span><b>{localTime(b.starts_at)}</b> <Link href={`/app/rezervasyon/${b.id}`}>{who(c)}</Link> <span className="muted">· {fn.get(b.field_id)}</span></span>
                    <WaButton phone={c?.phone} text={reminderText(venue.name, fn.get(b.field_id) ?? "", c?.name ?? "", b)} label="Hatırlat" />
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">Yarın için planlı rezervasyon yok.</p>}
        </div>
        <div className="box">
          <h2>Ödeme bekleyenler</h2>
          {debts.length ? (
            <ul className="list">
              {debts.slice(0, 10).map((d) => (
                <li key={d.customer_id}><Link href={`/app/musteriler/${d.customer_id}`}>{who(cl.get(d.customer_id))}</Link><span className="tag r">{tl(d.balance)}</span></li>
              ))}
            </ul>
          ) : <p className="muted">Bekleyen ödeme yok.</p>}
        </div>
      </div>
    </>
  );
}
