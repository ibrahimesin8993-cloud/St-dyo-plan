import Link from "next/link";
import { requireVenue } from "@/lib/venue";
import { DAYS, fdate, hhmm, hourLabel, localDate, today, tl } from "@/lib/util";
import { addSubscription, extendSubscription, stopSubscription } from "../actions";
import Flash from "../Flash";
import { who } from "../parts";

export default async function Abonmanlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, venue } = await requireVenue();
  const now = new Date().toISOString();
  const [{ data: subs }, { data: customers }, { data: fields }, { data: next }] = await Promise.all([
    supabase.from("subscriptions").select("*").order("active", { ascending: false }).order("weekday").order("start_time"),
    supabase.from("customers").select("id,name,team,phone").order("name"),
    supabase.from("fields").select("id,name,active,slot_minutes").order("sort").order("name"),
    supabase.from("bookings").select("subscription_id,starts_at").not("subscription_id", "is", null).in("status", ["planli", "geldi"]).gte("starts_at", now).order("starts_at"),
  ]);
  const cl = new Map((customers ?? []).map((c) => [c.id, c]));
  const fn = new Map((fields ?? []).map((f) => [f.id, f.name]));
  const info = new Map<string, { next?: string; last?: string; count: number }>();
  (next ?? []).forEach((b) => {
    const x = info.get(b.subscription_id!) ?? { count: 0 };
    if (!x.next) x.next = b.starts_at;
    x.last = b.starts_at;
    x.count++;
    info.set(b.subscription_id!, x);
  });
  const active = (subs ?? []).filter((s) => s.active);
  const weekly = active.reduce((a, s) => a + Number(s.price), 0);
  const soonEnding = 2; // takvimde 2 haftadan az kaldıysa uzatma uyarısı
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Abonmanlar <span className="muted">({active.length} aktif)</span></h1>
      </div>
      <p className="muted" style={{ marginTop: -6 }}>Her hafta aynı gün ve saatte oynayan takımlar. Abonman eklenince önümüzdeki 8 hafta takvime işlenir; dolu haftalar atlanır. Haftalık abonman geliri: <b>{tl(weekly)}</b></p>
      <details className="add">
        <summary className="btn">+ Yeni abonman</summary>
        <div className="box">
          <form action={addSubscription}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Takım / müşteri
                <select name="customer_id" defaultValue="">
                  <option value="">+ Yeni (aşağıya yaz)</option>
                  {(customers ?? []).map((c) => <option key={c.id} value={c.id}>{who(c)}</option>)}
                </select>
              </label>
              <label>Yeni: ad soyad<input name="new_name" placeholder="Takım kaptanı" /></label>
              <label>Yeni: telefon<input name="new_phone" type="tel" placeholder="05xx xxx xx xx" /></label>
              <label>Yeni: takım adı<input name="new_team" placeholder="Salı Akşamcıları" /></label>
              <label>Saha<select name="field_id" required>{(fields ?? []).filter((f) => f.active).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
              <label>Gün<select name="weekday" defaultValue="1">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
              <label>Saat<input type="time" name="time" step={1800} defaultValue={hourLabel(Math.min(21, venue.open_to - 1))} required /></label>
              <label>Süre (dk)<input type="number" name="minutes" min={30} max={240} step={30} placeholder="Saha süresi" /></label>
              <label>Seans ücreti (₺)<input type="number" name="price" min={0} placeholder="Boşsa saha fiyatı" /></label>
              <label>Başlangıç<input type="date" name="starts_on" defaultValue={today()} /></label>
              <label>Bitiş (isteğe bağlı)<input type="date" name="until" /></label>
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" />
              <span>Yeni müşteriyi aydınlattım; WhatsApp ile hatırlatma almayı kabul etti.</span>
            </label>
            <button style={{ marginTop: 10 }}>Abonmanı kaydet ve takvime işle</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Takım</th><th>Gün · saat</th><th>Saha</th><th>Ücret</th><th>Sıradaki</th><th>Takvimde son</th><th></th></tr></thead>
          <tbody>
            {(subs ?? []).map((s) => {
              const x = info.get(s.id);
              const c = cl.get(s.customer_id);
              return (
                <tr key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
                  <td><Link href={`/app/musteriler/${s.customer_id}`}>{who(c)}</Link></td>
                  <td>{DAYS[s.weekday]} {hhmm(s.start_time)} <span className="muted">({s.minutes} dk)</span></td>
                  <td>{fn.get(s.field_id)}</td>
                  <td>{tl(s.price)}</td>
                  <td>{x?.next ? fdate(localDate(x.next)) : "–"}</td>
                  <td>{x?.last ? <>{fdate(localDate(x.last))}{s.active && x.count <= soonEnding && <span className="tag w" style={{ marginLeft: 6 }}>uzat</span>}</> : "–"}</td>
                  <td>
                    {s.active ? (
                      <span className="btns">
                        <form action={extendSubscription} className="inline"><input type="hidden" name="id" value={s.id} /><button className="link">+8 hafta</button></form>
                        <form action={stopSubscription} className="inline"><input type="hidden" name="id" value={s.id} /><button className="danger">Bitir</button></form>
                      </span>
                    ) : <span className="muted">bitti{s.until ? ` · ${fdate(s.until)}` : ""}</span>}
                  </td>
                </tr>
              );
            })}
            {!subs?.length && <tr><td colSpan={7} className="muted">Henüz abonman yok. Her hafta düzenli gelen takımlarını ekle.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
