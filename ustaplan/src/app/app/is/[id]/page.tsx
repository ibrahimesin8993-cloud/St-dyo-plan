import Link from "next/link";
import { notFound } from "next/navigation";
import { JOB, requireFirm, siteUrl, type Address, type Device, type Item, type Job, type Leave, type Material, type Team, type Totals, type Warranty } from "@/lib/firm";
import { PAYKIND, SOURCE, UUID, addDays, at, dur, fdate, hour, localDate, mapLink, months, stamp, tl, today, ydate } from "@/lib/util";
import { addPayment, deleteJob, deletePayment, saveItems, toggleDone, updateJob } from "../../actions";
import CheckList from "../../CheckList";
import Flash from "../../Flash";
import ItemsEditor from "../../ItemsEditor";
import { Stars, StatusButtons, StatusTag, WaButton, confirmText, customerName, doneText, remindText, teamBusy, time } from "../../parts";

export default async function Is({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, firm } = await requireFirm();
  const { data } = await supabase.from("jobs").select(JOB).eq("id", id).maybeSingle();
  if (!data) notFound();
  const j = data as Job, day = localDate(j.starts_at), here = `/app/is/${id}`;
  const [{ data: adr }, { data: ts }, { data: near }, { data: ls }, { data: pays }, { data: tot }, { data: is }, { data: ms }, { data: dv }, { data: ws }, { data: back }, site] = await Promise.all([
    supabase.from("addresses").select("*").eq("customer_id", j.customer_id).order("created_at"),
    supabase.from("teams").select("*").order("sort").order("name"),
    supabase.from("jobs").select("id,team_id,starts_at,minutes,days,last_day,busy_until,status").gte("last_day", addDays(day, -1)).lt("starts_at", at(addDays(j.last_day, 2), "00:00")),
    supabase.from("leaves").select("*").lte("starts", j.last_day).gte("ends", day),
    supabase.from("payments").select("*").eq("job_id", id).order("created_at"),
    supabase.from("job_totals").select("*").eq("job_id", id).maybeSingle(),
    supabase.from("job_items").select("*").eq("job_id", id).order("sort").order("name"),
    supabase.from("materials").select("*").eq("active", true).order("name"),
    supabase.from("devices").select("*").eq("customer_id", j.customer_id).order("name"),
    supabase.from("warranties").select("*").eq("job_id", id).order("kind"),
    supabase.from("jobs").select("id,title,starts_at,status").eq("warranty_of", id).order("starts_at"),
    siteUrl(),
  ]);
  const teams = (ts ?? []) as Team[], team = teams.find((t) => t.id === j.team_id), addresses = (adr ?? []) as Address[], a = addresses.find((x) => x.id === j.address_id), items = (is ?? []) as Item[], devices = (dv ?? []) as Device[], device = devices.find((x) => x.id === j.device_id);
  const busy = teamBusy(j, teams, near ?? [], (ls ?? []) as Leave[], firm.travel_min);
  const t = tot as Totals, sum = Number(t.total), left = Math.round((sum - Number(t.paid)) * 100) / 100, warranties = (ws ?? []) as Warranty[], open = j.status === "talep" || j.status === "planli";
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?d=${day}`}>← Takvim</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 30 }}><Link href={`/app/musteriler/${j.customer_id}`}>{customerName(j)}</Link> <StatusTag status={j.status} /></h1>
        <div className="btns" style={{ alignItems: "center" }}>
          <StatusButtons j={j} back={here} />
          {j.status === "planli" && <WaButton phone={j.customers?.phone} text={j.source === "online" ? confirmText(firm.name, j, site) : remindText(firm.name, j, site)} label={j.source === "online" ? "Onayı bildir" : "Hatırlat"} />}
          {j.source === "online" && open && !Number(t.total) && <Link className="btn small ghost" href={`/app/teklifler/yeni?c=${j.customer_id}&adres=${j.address_id}`}>Teklif hazırla</Link>}
          {j.status === "bitti" && !j.quote_id && !sum && <Link className="btn small" href={`/app/teklifler/yeni?c=${j.customer_id}&adres=${j.address_id}`}>Teklif hazırla</Link>}
          {j.status === "bitti" && <WaButton phone={j.customers?.phone} text={doneText(firm.name, j, left, site)} label={left > 0 ? "Ödeme iste" : "Teşekkür et"} />}
        </div>
      </div>
      <p style={{ marginTop: 0 }}><b>{j.days === 1 && `${fdate(day, true)}, `}{time(j)}</b> · {j.title} · {team?.name ?? "ekip atanmadı"}</p>
      {j.quote_id && <p className="muted">Onaylanan tekliften açıldı. <Link href={`/app/teklifler/${j.quote_id}`}>Teklifi gör</Link>. Ekibin sahada eklediği malzeme tutarı değiştirmez, stoktan düşer.</p>}
      {j.warranty_of && <p className="muted">Garanti kapsamında gidiliyor. <Link href={`/app/is/${j.warranty_of}`}>İlk işi gör</Link></p>}
      {j.claim_at && <p className="note warn">Müşteri {stamp(j.claim_at)} tarihinde garanti talebi yazdı: “{j.claim_note}”. {(back ?? []).some((x) => x.status !== "iptal") ? "Garanti işi açıldı." : <Link href={`/app/yeni?garanti=${id}`}>Garanti işi aç</Link>}</p>}
      {j.status === "iptal" && j.cancelled_by === "musteri" && <p className="note warn">Müşteri kendi sayfasından iptal etti.</p>}
      <div className="cols">
        <div className="box">
          <h2>Adres</h2>
          <p style={{ margin: "0 0 6px" }}><b>{a?.label}</b>{a?.district && ` · ${a.district}`}<br />{a?.address}</p>
          {a?.entry_note && <p style={{ margin: "0 0 6px" }}>Kapı / anahtar: <b>{a.entry_note}</b></p>}
          {a?.note && <p style={{ margin: "0 0 6px" }}>Adres notu: {a.note}</p>}
          {device && <p style={{ margin: "0 0 6px" }}>Cihaz: <b>{device.name}</b>{device.serial && `, seri no ${device.serial}`}</p>}
          {j.note && <p className="note" style={{ margin: "10px 0" }}>{j.note}</p>}
          {j.report && <p style={{ margin: "10px 0" }}>Ekibin notu: {j.report}</p>}
          {a && <a href={mapLink(a.district, a.address)} target="_blank" rel="noopener noreferrer">Haritada aç</a>}
          <p className="muted" style={{ marginTop: 14 }}>{SOURCE[j.source]}{j.started_at && ` · başladı ${hour(j.started_at)}`}{j.finished_at && ` · bitti ${stamp(j.finished_at)}${j.days === 1 ? ` (${dur(Math.max(1, Math.round((new Date(j.finished_at).getTime() - new Date(j.started_at!).getTime()) / 6e4)))})` : ""}`}</p>
          {j.rating && <p>Müşteri puanı: <Stars n={j.rating} />{j.rating_note && <> “{j.rating_note}”</>}</p>}
        </div>
        <div className="box">
          <h2>Hesap</h2>
          <ul className="list">
            <li><span>İşin tutarı</span><b>{tl(sum)}</b></li>
            {(pays ?? []).map((p) => (
              <li key={p.id}><span>{fdate(p.date)} · {PAYKIND[p.kind]} · {p.method}{p.team_id && ` · ${teams.find((t) => t.id === p.team_id)?.name ?? "ekip"} aldı`}</span>
                <span><b>{p.kind === "iade" ? "+" : "−"}{tl(p.amount)}</b> <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>
            ))}
            <li className="sum"><span>{left < 0 ? "Fazla ödeme" : "Kalan"}</span><b style={{ color: left > 0 && j.status === "bitti" ? "var(--bad)" : undefined }}>{tl(Math.abs(left))}</b></li>
          </ul>
          {j.status !== "iptal" && left > 0 && (
            <form action={addPayment} key={left} className="grid">
              <input type="hidden" name="customer_id" value={j.customer_id} /><input type="hidden" name="job_id" value={id} /><input type="hidden" name="back" value={here} />
              <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required defaultValue={left} /></label>
              <label>Yöntem<select name="method"><option>Nakit</option><option>Havale</option><option>Kart</option></select></label>
              <button>Tahsil et</button>
            </form>
          )}
        </div>
        {j.checklist.length > 0 && (
          <div className="box">
            <h2>Kontrol listesi <span className="muted">{j.done.length} / {j.checklist.length}</span></h2>
            <CheckList key={j.done.join()} items={j.checklist} done={j.done} save={toggleDone.bind(null, id)} disabled={open || j.status === "iptal"} />
            {open && <p className="muted">Ekip işe başlayınca telefonundan işaretler.</p>}
          </div>
        )}
        {(warranties.length > 0 || (back ?? []).length > 0 || (j.warranty_months > 0 && j.status !== "iptal")) && (
          <div className="box">
            <h2>Garanti</h2>
            {warranties.length > 0 ? <ul className="list">{warranties.map((w) => <li key={w.item_id ?? "is"}><span>{w.kind === "urun" ? w.name : "İşçilik"} <span className="muted">{months(w.months)}{w.serial && ` · seri no ${w.serial}`}</span></span><span>{ydate(w.until)} {w.until < today() ? <span className="tag r">bitti</span> : <span className="tag g">sürüyor</span>}</span></li>)}</ul> : j.status !== "bitti" && <p className="muted">İş bitince {months(j.warranty_months)} işçilik garantisi başlar.</p>}
            {(back ?? []).map((x) => <p key={x.id} className="muted">Garanti işi: <Link href={`/app/is/${x.id}`}>{fdate(localDate(x.starts_at))}, {x.title}</Link></p>)}
            {warranties.some((w) => w.until >= today()) && <Link className="btn small ghost" href={`/app/yeni?garanti=${id}`} style={{ marginTop: 8 }}>Garanti işi aç</Link>}
          </div>
        )}
        <div className="box">
          <h2>Değiştir</h2>
          <form action={updateJob} key={JSON.stringify([j.starts_at, j.team_id, j.days, j.minutes, j.note, j.title, j.report, j.device_id])}>
            <input type="hidden" name="id" value={id} />
            <div className="fields">
              <label>Gün<input type="date" name="day" required defaultValue={day} /></label>
              <label>Saat<input type="time" name="time" required defaultValue={hour(j.starts_at)} /></label>
              <label>Süre (saat)<input type="number" name="minutes" min={0.25} max={12} step="any" required defaultValue={j.minutes / 60} /></label>
              <label>Kaç gün<input type="number" name="days" min={1} max={60} required defaultValue={j.days} /></label>
              <label>Ekip<select name="team_id" defaultValue={j.team_id ?? ""}><option value="">Ekip yok</option>{teams.filter((t) => t.active || t.id === j.team_id).map((t) => <option key={t.id} value={t.id}>{t.name}{busy.get(t.id) && ` (${busy.get(t.id)})`}</option>)}</select></label>
              <label>Adres<select name="address_id" defaultValue={j.address_id}>{addresses.filter((x) => x.active || x.id === j.address_id).map((x) => <option key={x.id} value={x.id}>{x.label}{x.district && `, ${x.district}`}</option>)}</select></label>
              <label>İşin adı<input name="title" required maxLength={100} defaultValue={j.title} /></label>
              {devices.length > 0 && <label>Cihaz<select name="device_id" defaultValue={j.device_id ?? ""}><option value="">Seçilmedi</option>{devices.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
            </div>
            <label>Arıza / iş notu (ekip görür)<input name="note" maxLength={500} defaultValue={j.note ?? ""} /></label>
            <label>Ne yapıldı (müşteri görür)<input name="report" maxLength={500} defaultValue={j.report ?? ""} /></label>
            <button className="ghost">Değişikliği kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>Ekibin yanındaki “dolu” bilgisi işin şu anki saatine göredir.</p>
        </div>
      </div>
      {j.status !== "iptal" && (
        <div className="box">
          <h2>İşçilik ve malzeme</h2>
          <form action={saveItems} key={JSON.stringify([items, j.vat, j.discount, j.warranty_months])}>
            <input type="hidden" name="id" value={id} />
            <ItemsEditor items={items} materials={(ms ?? []) as Material[]} vat={j.vat} discount={j.discount} serial />
            <div className="btns" style={{ alignItems: "end", marginTop: 10 }}>
              <label style={{ margin: 0 }}>İşçilik garantisi (ay)<input type="number" name="warranty_months" min={0} max={120} required defaultValue={j.warranty_months} style={{ width: 150, display: "block" }} /></label>
              <button>Hesabı kaydet</button>
            </div>
          </form>
        </div>
      )}
      <div className="btns">
        <Link className="btn ghost" href={`/d/${j.token}`} target="_blank">Müşterinin gördüğü sayfa{j.status === "bitti" && " ve garanti belgesi"}</Link>
        <details><summary className="more">İşi sil</summary>
          <form action={deleteJob}><input type="hidden" name="id" value={id} /><p className="muted">Yanlış girilen kayıt için. Yapılmayan işi iptal etmen yeterli{day < today() && "; silersen geçmişten de kalkar"}.</p><button className="danger">Evet, kalıcı sil</button></form>
        </details>
      </div>
    </>
  );
}
