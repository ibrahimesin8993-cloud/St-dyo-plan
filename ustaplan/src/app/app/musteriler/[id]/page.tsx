import Link from "next/link";
import { notFound } from "next/navigation";
import { JOB, QUOTE, requireFirm, type Address, type Device, type Due, type Job, type QTotals, type Quote, type Stats, type Team } from "@/lib/firm";
import { PAYKIND, UUID, fdate, localDate, mapLink, qstatus, tl, today, ydate } from "@/lib/util";
import { addPayment, deleteCustomer, deletePayment, saveAddress, saveDevice, updateCustomer } from "../../actions";
import Flash from "../../Flash";
import { QuoteTag, StatusTag, WaButton, total } from "../../parts";
import { AddressFields } from "../../CustomerFields";

function DeviceForm({ d, customer, addresses }: { d?: Device; customer: string; addresses: Address[] }) {
  return (
    <form action={saveDevice} style={{ marginTop: 10 }}>
      <input type="hidden" name="customer_id" value={customer} />{d && <input type="hidden" name="id" value={d.id} />}
      <div className="fields">
        <label>Cihaz<input name="name" required minLength={2} maxLength={100} defaultValue={d?.name} placeholder="Ör. Salon kliması, 12.000 BTU" /></label>
        <label>Seri no<input name="serial" maxLength={60} defaultValue={d?.serial ?? ""} /></label>
        <label>Adres<select name="address_id" defaultValue={d?.address_id}>{addresses.map((a) => <option key={a.id} value={a.id}>{a.label}{a.district && `, ${a.district}`}</option>)}</select></label>
        <label>Kaç ayda bir bakım<input type="number" name="every_months" min={0} max={60} defaultValue={d ? d.every_months ?? 0 : 12} /></label>
        <label>Son bakım / montaj<input type="date" name="last_done" required defaultValue={d?.last_done ?? today()} /></label>
      </div>
      {d && <label className="check"><input type="checkbox" name="active" defaultChecked={d.active} /><span>Kullanımda</span></label>}
      <button className="ghost">{d ? "Cihazı kaydet" : "Cihazı ekle"}</button>
      <p className="muted">0 yazarsan bakım hatırlatılmaz. Bu cihaz için açılan iş bitince son bakım kendiliğinden yenilenir.</p>
    </form>
  );
}

export default async function Musteri({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, owner, firm } = await requireFirm();
  const [{ data: c }, { data: js }, { data: pays }, { data: st }, { data: as }, { data: ds }, { data: du }, { data: qs }, { data: qt }, { data: ts }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("jobs").select(JOB).eq("customer_id", id).order("starts_at", { ascending: false }).limit(200),
    supabase.from("payments").select("*").eq("customer_id", id).order("date", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("customer_stats").select("*").eq("customer_id", id).maybeSingle(),
    supabase.from("addresses").select("*").eq("customer_id", id).order("active", { ascending: false }).order("created_at"),
    supabase.from("devices").select("*").eq("customer_id", id).order("active", { ascending: false }).order("name"),
    supabase.from("device_due").select("*").eq("customer_id", id),
    supabase.from("quotes").select(QUOTE).eq("customer_id", id).order("no", { ascending: false }),
    supabase.from("quote_totals").select("*"),
    supabase.from("teams").select("id,name"),
  ]);
  if (!c) notFound();
  const here = `/app/musteriler/${id}`, x = st as Stats | null, jobs = (js ?? []) as Job[], addresses = (as ?? []) as Address[], devices = (ds ?? []) as Device[], quotes = (qs ?? []) as Quote[], team = new Map(((ts ?? []) as Team[]).map((t) => [t.id, t.name]));
  const balance = Number(x?.balance ?? 0), now = new Date(), next = jobs.filter((j) => new Date(j.starts_at) > now && j.status !== "bitti").reverse(), past = jobs.filter((j) => !next.includes(j));
  const districts = (firm.districts ?? "").split(",").map((d) => d.trim()).filter(Boolean);
  const debt = `Merhaba ${c.name.split(" ")[0]}, bugüne kadar yapılan işler için kalan hesabınız ${tl(balance)}.${firm.payment_note ? " " + firm.payment_note : ""} ${firm.name}`;
  const jobRow = (j: Job) => <li key={j.id}><span><Link href={`/app/is/${j.id}`}>{fdate(localDate(j.starts_at))} {j.starts_at.slice(0, 4)}</Link> <span className="muted">{[j.title, j.team_id && team.get(j.team_id)].filter(Boolean).join(" · ")}</span></span><span>{tl(total(j))} <StatusTag status={j.status} /></span></li>;
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/musteriler">← Müşteriler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 30 }}>{c.name}{c.company && <span className="muted" style={{ fontSize: 18 }}> · {c.company}</span>}</h1>
        <div className="btns" style={{ alignItems: "center" }}>
          <Link className="btn" href={`/app/yeni?c=${id}`}>+ İş ekle</Link><Link className="btn ghost" href={`/app/teklifler/yeni?c=${id}`}>+ Teklif</Link>
          <WaButton phone={c.phone} text={balance > 0 ? debt : `Merhaba ${c.name.split(" ")[0]}, `} label={balance > 0 ? "Hesabı gönder" : "WhatsApp yaz"} />
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Biten iş</span><b>{x?.jobs ?? 0}</b><span>{x?.rating ? `ortalama ${String(x.rating).replace(".", ",")} puan` : "puan vermedi"}</span></div>
        <div className="kpi"><span>Toplam iş tutarı</span><b>{tl(x?.billed)}</b></div>
        <div className="kpi"><span>Ödenen</span><b>{tl(x?.paid)}</b></div>
        <div className="kpi"><span>{balance >= 0 ? "Borç" : "Avans"}</span><b style={{ color: balance > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(balance))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Adres kartları</h2>
          {addresses.map((a) => (
            <details key={JSON.stringify(a)} className="line" style={{ opacity: a.active ? 1 : 0.6 }}>
              <summary><b>{a.label}</b> <span className="muted">{a.district}</span> {!a.active && <span className="tag r">kapalı</span>}<br /><span className="muted">{a.address}</span></summary>
              <p><a href={mapLink(a.district, a.address)} target="_blank" rel="noopener noreferrer">Haritada aç</a></p>
              <form action={saveAddress}>
                <input type="hidden" name="customer_id" value={id} /><input type="hidden" name="id" value={a.id} />
                <AddressFields a={a} districts={districts} />
                <label className="check"><input type="checkbox" name="active" defaultChecked={a.active} /><span>Kullanımda</span></label>
                <button className="ghost">Adresi kaydet</button>
              </form>
            </details>
          ))}
          <details className="line" key={"yeni" + addresses.length}><summary className="more">+ Adres ekle</summary>
            <form action={saveAddress} style={{ marginTop: 10 }}><input type="hidden" name="customer_id" value={id} /><AddressFields districts={districts} /><button>Adresi ekle</button></form>
          </details>
        </div>
        <div className="box">
          <h2>Cihazlar ve bakım</h2>
          {devices.map((d) => {
            const x = ((du ?? []) as Due[]).find((v) => v.device_id === d.id);
            return (
              <details key={JSON.stringify(d)} className="line" style={{ opacity: d.active ? 1 : 0.6 }}>
                <summary><b>{d.name}</b> <span className="muted">{d.serial && `seri no ${d.serial} · `}son bakım {ydate(x?.last_done)}{x?.due && `, sıradaki ${ydate(x.due)}`}</span> {d.active && x?.due && x.due < today() && !x.planned && <span className="tag r">gecikti</span>}</summary>
                <DeviceForm d={d} customer={id} addresses={addresses} />
                {d.active && <p><Link href={`/app/yeni?cihaz=${d.id}`}>Bakım işi aç</Link></p>}
              </details>
            );
          })}
          {addresses.length > 0 ? <details className="line" key={"yeni" + devices.length}><summary className="more">+ Cihaz ekle</summary><DeviceForm customer={id} addresses={addresses} /></details> : <p className="muted">Cihaz eklemek için önce adres ekle.</p>}
        </div>
        <div className="box">
          <h2>Teklifler</h2>
          <ul className="list">{quotes.map((q) => <li key={q.id}><span><Link href={`/app/teklifler/${q.id}`}>{q.no}. {q.title}</Link></span><span>{tl(((qt ?? []) as QTotals[]).find((x) => x.quote_id === q.id)?.total)} <QuoteTag status={qstatus(q)} /></span></li>)}{!quotes.length && <li className="muted">Teklif verilmedi</li>}</ul>
        </div>
        <div className="box">
          <h2>İşler</h2>
          {next.length > 0 && <><h3 style={{ fontSize: 16, marginTop: 8 }}>Gelecek</h3><ul className="list">{next.slice(0, 5).map(jobRow)}</ul>{next.length > 5 && <p className="muted">ve {next.length - 5} iş daha</p>}</>}
          <h3 style={{ fontSize: 16, marginTop: 14 }}>Geçmiş</h3>
          <ul className="list">{past.slice(0, 30).map(jobRow)}{!past.length && <li className="muted">Henüz iş yok</li>}</ul>
        </div>
        <div className="box">
          <h2>Ödemeler ve borç</h2>
          <form action={addPayment} key={(pays ?? []).length + String(balance)}>
            <input type="hidden" name="customer_id" value={id} /><input type="hidden" name="back" value={here} />
            <div className="fields" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))" }}>
              <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required defaultValue={balance > 0 ? balance : undefined} /></label>
              <label>Tür<select name="kind"><option value="odeme">Ödeme</option><option value="iade">Müşteriye iade</option></select></label>
              <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
              <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            </div>
            <button>Kaydet</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => (
              <li key={p.id}><span>{fdate(p.date)} · {PAYKIND[p.kind]} · {p.method}</span>
                <span><b>{p.kind === "iade" && "−"}{tl(p.amount)}</b> <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>
            ))}
          </ul>
          <p className="muted">Borç: biten işlerin tutarı eksi alınan ödemeler. Planlı işler borç sayılmaz; önceden alınan para avans görünür.</p>
        </div>
        <div className="box">
          <h2>Bilgiler</h2>
          <form action={updateCustomer} key={JSON.stringify(c)}>
            <input type="hidden" name="id" value={id} />
            <label>Ad soyad<input name="name" defaultValue={c.name} required minLength={2} maxLength={100} /></label>
            <label>Telefon<input name="phone" type="tel" maxLength={30} defaultValue={c.phone ?? ""} /></label>
            <label>Firma<input name="company" maxLength={100} defaultValue={c.company ?? ""} /></label>
            <label>E-posta<input name="email" type="email" maxLength={200} defaultValue={c.email ?? ""} /></label>
            <label>Not (sağlık bilgisi yazma)<input name="note" maxLength={500} defaultValue={c.note ?? ""} /></label>
            <label className="check"><input type="checkbox" name="consent" defaultChecked={!!c.consent_at} /><span>Aydınlatıldı, WhatsApp ile yazılabilir</span></label>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>İzin kaydı: {c.consent_at ? new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "yok"}{c.source === "online" && " (online talep formundan)"}</p>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Müşteri isterse verilerini kendisine verebilir (m.11) veya silme talebinde tamamen silebilirsin. Kalıcı silmeyi yalnızca firma sahibi yapabilir.</p>
        <div className="btns" style={{ alignItems: "end" }}>
          <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
          {owner && (
            <form action={deleteCustomer} className="btns" style={{ alignItems: "end" }}>
              <input type="hidden" name="id" value={id} />
              <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
              <button className="danger">Müşteriyi ve tüm kayıtlarını kalıcı sil</button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
