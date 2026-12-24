import Link from "next/link";
import { notFound } from "next/navigation";
import { requireVenue } from "@/lib/venue";
import { fdate, localDate, localTime, tl } from "@/lib/util";
import { addPayment, deleteBooking, moveBooking } from "../../actions";
import Flash from "../../Flash";
import { StatusButtons, StatusTag, WaButton, depositText, reminderText, who, type Booking } from "../../parts";

export default async function Rezervasyon({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, venue } = await requireVenue();
  const { data: b } = await supabase.from("bookings").select("*").eq("id", id).maybeSingle();
  if (!b) notFound();
  const [{ data: c }, { data: fields }, { data: pays }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", b.customer_id).single(),
    supabase.from("fields").select("id,name,active").order("sort").order("name"),
    supabase.from("payments").select("*").eq("booking_id", id).order("date"),
  ]);
  const here = `/app/rezervasyon/${id}`;
  const d = localDate(b.starts_at);
  const field = (fields ?? []).find((f) => f.id === b.field_id);
  const kapora = (pays ?? []).filter((p) => p.kind === "kapora").reduce((a, p) => a + Number(p.amount), 0);
  const paid = (pays ?? []).reduce((a, p) => a + Number(p.amount), 0);
  const left = Math.max(0, Number(b.price) - paid);
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?d=${d}`}>← Takvim</Link></p>
      <div className="grid2">
        <div className="box">
          <h2 style={{ fontSize: 24 }}><Link href={`/app/musteriler/${b.customer_id}`} style={{ color: "inherit" }}>{who(c ?? undefined)}</Link></h2>
          <p style={{ margin: "4px 0 6px" }}>
            {fdate(d, true)} · {localTime(b.starts_at)}–{localTime(b.ends_at)} · {field?.name} · {tl(b.price)} <StatusTag status={b.status} />
          </p>
          <p className="muted" style={{ margin: "0 0 12px" }}>
            Kapora: {tl(kapora)} / {tl(b.deposit)} istendi · Kalan ücret: <b>{tl(left)}</b>
            {b.subscription_id && <> · <Link href="/app/abonmanlar">abonman</Link></>}
            {b.note && <><br />Not: {b.note}</>}
          </p>
          <div className="btns" style={{ alignItems: "center" }}>
            <StatusButtons b={b as Booking} back={here} />
            {b.status === "talep" && Number(b.deposit) > 0
              ? <WaButton phone={c?.phone} text={depositText(venue.name, c?.name ?? "", b as Booking, venue.deposit_note)} label="WhatsApp: kapora iste" />
              : <WaButton phone={c?.phone} text={reminderText(venue.name, field?.name ?? "", c?.name ?? "", b as Booking)} label="WhatsApp hatırlatma" />}
          </div>
        </div>
        <div className="box">
          <h2>Ödeme al</h2>
          <form action={addPayment} className="grid">
            <input type="hidden" name="customer_id" value={b.customer_id} />
            <input type="hidden" name="booking_id" value={b.id} />
            <input type="hidden" name="back" value={here} />
            <label>Tür<select name="kind" defaultValue={b.status === "talep" ? "kapora" : "ucret"}><option value="kapora">Kapora</option><option value="ucret">Saha ücreti</option></select></label>
            <label>Tutar (₺)<input type="number" name="amount" min={1} required defaultValue={b.status === "talep" ? Number(b.deposit) || undefined : left || undefined} /></label>
            <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
            <button>Kaydet</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => <li key={p.id}><span>{fdate(p.date)} · {p.kind === "kapora" ? "Kapora" : "Ücret"} · {p.method}</span><b>{tl(p.amount)}</b></li>)}
          </ul>
        </div>
        <div className="box">
          <h2>Saati, sahayı veya ücreti değiştir</h2>
          <form action={moveBooking} className="grid">
            <input type="hidden" name="id" value={b.id} />
            <input type="hidden" name="back" value={here} />
            <label>Saha<select name="field_id" defaultValue={b.field_id}>{(fields ?? []).filter((f) => f.active || f.id === b.field_id).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
            <label>Tarih<input type="date" name="date" defaultValue={d} required /></label>
            <label>Saat<input type="time" name="time" defaultValue={localTime(b.starts_at)} step={1800} required /></label>
            <label>Ücret (₺)<input type="number" name="price" min={0} defaultValue={Number(b.price)} /></label>
            <label>Kapora (₺)<input type="number" name="deposit" min={0} defaultValue={Number(b.deposit)} /></label>
            <button className="ghost">Kaydet</button>
          </form>
        </div>
      </div>
      <form action={deleteBooking}>
        <input type="hidden" name="id" value={b.id} />
        <input type="hidden" name="back" value={`/app/takvim?d=${d}`} />
        <button className="danger">Rezervasyonu sil</button>
      </form>
    </>
  );
}
