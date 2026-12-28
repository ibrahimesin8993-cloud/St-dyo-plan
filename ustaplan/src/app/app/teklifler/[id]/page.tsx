import Link from "next/link";
import { notFound } from "next/navigation";
import { QUOTE, requireFirm, siteUrl, type Item, type Material, type QTotals, type Quote, type Team } from "@/lib/firm";
import { PAYKIND, UUID, VATS, addDays, amount, fdate, months, qstatus, stamp, sums, tl, today, ydate } from "@/lib/util";
import { addPayment, convertQuote, copyQuote, deletePayment, deleteQuote, saveQuote, setQuoteStatus } from "../../actions";
import Flash from "../../Flash";
import { QuoteTag, WaButton, customerName, place, quoteText } from "../../parts";
import QuoteFields from "../QuoteFields";

export default async function Teklif({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, firm } = await requireFirm();
  const [{ data }, { data: is }, { data: tt }, { data: ms }, { data: ts }, { data: pays }, site] = await Promise.all([
    supabase.from("quotes").select(QUOTE).eq("id", id).maybeSingle(),
    supabase.from("quote_items").select("*").eq("quote_id", id).order("sort"),
    supabase.from("quote_totals").select("*").eq("quote_id", id).maybeSingle(),
    supabase.from("materials").select("*").eq("active", true).order("name"),
    supabase.from("teams").select("*").eq("active", true).order("sort").order("name"),
    supabase.from("payments").select("*").eq("quote_id", id).order("created_at"),
    siteUrl(),
  ]);
  if (!data) notFound();
  const q = data as Quote, items = (is ?? []) as Item[], t = tt as QTotals, st = qstatus(q), here = `/app/teklifler/${id}`, teams = (ts ?? []) as Team[], locked = q.status === "onaylandi", s = sums(items, q.discount, q.vat);
  const Btn = ({ to, label, cls = "" }: { to: string; label: string; cls?: string }) => <form action={setQuoteStatus} className="inline"><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={to} /><button className={cls}>{label}</button></form>;
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/teklifler">← Teklifler</Link></p>
      <div className="row">
        <h1>Teklif {q.no}: <Link href={`/app/musteriler/${q.customer_id}`}>{customerName(q)}</Link> <QuoteTag status={st} /></h1>
        <div className="btns" style={{ alignItems: "center" }}>
          {q.status === "taslak" && <Btn to="gonderildi" label="Göndermeye hazırla" />}
          {st === "gonderildi" && <WaButton phone={q.customers?.phone} text={quoteText(firm.name, q, Number(t.total), site)} label="WhatsApp'tan gönder" />}
          {q.status === "gonderildi" && <><Btn to="onaylandi" label="Müşteri onayladı" cls="ghost" /><Btn to="reddedildi" label="Reddetti" cls="danger" /></>}
          {(q.status === "reddedildi" || (locked && !t.job_id)) && <Btn to="gonderildi" label={locked ? "Onayı geri al" : "Yeniden aç"} cls="link" />}
          {q.status !== "taslak" && <Link className="btn ghost" href={`/t/${q.token}`} target="_blank">Müşterinin gördüğü teklif</Link>}
        </div>
      </div>
      <p className="muted">{place(q.addresses)} · {q.addresses?.address}{q.sent_at && ` · ${stamp(q.sent_at)} açıldı`}</p>
      {st === "suresi" && <p className="note warn">Süresi doldu, müşteri artık onaylayamaz. Geçerlilik gününü ileri alıp kaydedersen yeniden açılır.</p>}
      {q.answered_at && (
        <p className={`note ${locked ? "" : "warn"}`}>
          {q.answered_by === "musteri" ? `${q.answer_name ?? "Müşteri"} bağlantıdan ${locked ? "onayladı" : "reddetti"}` : locked ? "Onay senin tarafından işaretlendi" : "Red senin tarafından işaretlendi"}, {stamp(q.answered_at)}.{q.answer_note && ` “${q.answer_note}”`}
        </p>
      )}
      {locked && (t.job_id ? <p className="note">Bu teklif işe çevrildi. <Link href={`/app/is/${t.job_id}`}>İş emrini aç</Link></p> : (
        <div className="box alert" style={{ borderColor: "var(--ok)" }}>
          <h2>İş gününü ver</h2>
          <form action={convertQuote}>
            <input type="hidden" name="id" value={id} />
            <div className="fields">
              <label>Başlangıç günü<input type="date" name="day" required defaultValue={addDays(today(), 1)} /></label>
              <label>Saat<input type="time" name="time" required defaultValue={firm.work_start.slice(0, 5)} /></label>
              <label>Günde kaç saat<input type="number" name="minutes" min={0.25} max={12} step={0.25} required defaultValue={q.days > 1 ? 8 : 4} /></label>
              <label>Kaç gün sürer<input type="number" name="days" min={1} max={60} required defaultValue={q.days} /></label>
              <label>Ekip<select name="team_id">{teams.map((x) => <option key={x.id} value={x.id}>{x.name}{x.members && ` (${x.members})`}</option>)}<option value="">Sonra atayacağım</option></select></label>
            </div>
            <label>Ekibe not<input name="note" maxLength={500} placeholder="Ör. asansör yok, malzeme sabah alınacak" /></label>
            <button>İş emrine çevir</button>
          </form>
          <p className="muted" style={{ marginBottom: 0 }}>Aradaki tatil günleri de sayılır. Kalemler, garanti ve kapora iş emrine geçer, malzeme ayrılır.</p>
        </div>
      ))}
      {locked ? (
        <div className="box scroll">
          <h2>{q.title}</h2>
          <table>
            <thead><tr><th>Kalem</th><th>Miktar</th><th>Birim fiyat</th><th>Tutar</th></tr></thead>
            <tbody>{items.map((i) => <tr key={i.id}><td>{i.name}{i.warranty_months > 0 && <span className="muted"> · {months(i.warranty_months)} garanti</span>}</td><td>{amount(i.qty, i.unit)}</td><td>{tl(i.price)}</td><td>{tl(Number(i.qty) * Number(i.price))}</td></tr>)}</tbody>
          </table>
          <div className="totals">
            {Number(q.discount) > 0 && <div><span>İndirim</span><b>−{tl(q.discount)}</b></div>}
            <div><span>{VATS[q.vat]}</span>{q.vat > 0 && <b>{tl(s.vat)}</b>}</div>
            <div className="big"><span>Toplam</span><span>{tl(t.total)}</span></div>
          </div>
          <p className="muted">İşçilik garantisi {q.warranty_months ? months(q.warranty_months) : "yok"}, {q.days} gün.{Number(t.cost) > 0 && ` Maliyet ${tl(t.cost)} (yalnızca sen görürsün).`}{q.note && ` Not: ${q.note}`}</p>
        </div>
      ) : (
        <form action={saveQuote} key={JSON.stringify([q, items])}>
          <input type="hidden" name="id" value={id} />
          <QuoteFields q={q} items={items} materials={(ms ?? []) as Material[]} firm={firm} />
          <button style={{ marginBottom: 20 }}>Değişiklikleri kaydet</button>
        </form>
      )}
      {locked && !t.job_id && (
        <div className="box">
          <h2>Kapora</h2>
          <form action={addPayment} className="grid" key={(pays ?? []).length}>
            <input type="hidden" name="customer_id" value={q.customer_id} /><input type="hidden" name="quote_id" value={id} /><input type="hidden" name="back" value={here} />
            <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required /></label>
            <label>Yöntem<select name="method"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
            <button className="ghost">Kaporayı kaydet</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>{(pays ?? []).map((p) => <li key={p.id}><span>{fdate(p.date)} · {PAYKIND[p.kind]} · {p.method}</span><span><b>{tl(p.amount)}</b> <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>)}</ul>
        </div>
      )}
      <div className="btns" style={{ alignItems: "center" }}>
        <form action={copyQuote}><input type="hidden" name="id" value={id} /><button className="ghost">Kopyasını çıkar</button></form>
        {!locked && <details><summary className="more">Teklifi sil</summary><form action={deleteQuote}><input type="hidden" name="id" value={id} /><button className="danger">Evet, kalıcı sil</button></form></details>}
      </div>
      <p className="muted">{ydate(q.valid_until)} tarihine kadar geçerli.</p>
    </>
  );
}
