import Link from "next/link";
import { notFound } from "next/navigation";
import { JOB, requireFirm, siteUrl, type Address, type Job, type Leave, type Plan, type Team, type Totals } from "@/lib/firm";
import { PAYKIND, SOURCE, UUID, addDays, amount, at, dur, fdate, hour, localDate, mapLink, rule, span, stamp, tl, today } from "@/lib/util";
import { addPayment, deleteJob, deletePayment, toggleDone, updateJob } from "../../actions";
import CheckList from "../../CheckList";
import Flash from "../../Flash";
import { Stars, StatusButtons, StatusTag, WaButton, confirmText, customerName, doneText, remindText, teamBusy, total } from "../../parts";

export default async function Is({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, firm } = await requireFirm();
  const { data } = await supabase.from("jobs").select(JOB).eq("id", id).maybeSingle();
  if (!data) notFound();
  const j = data as Job, day = localDate(j.starts_at), here = `/app/is/${id}`;
  const [{ data: adr }, { data: ts }, { data: near }, { data: ls }, { data: pays }, { data: tot }, { data: pl }, site] = await Promise.all([
    supabase.from("addresses").select("*").eq("customer_id", j.customer_id).order("created_at"),
    supabase.from("teams").select("*").order("sort").order("name"),
    supabase.from("jobs").select("id,team_id,starts_at,minutes,busy_until,status").gte("starts_at", at(addDays(day, -1), "00:00")).lt("starts_at", at(addDays(day, 2), "00:00")),
    supabase.from("leaves").select("*").lte("starts", day).gte("ends", day),
    supabase.from("payments").select("*").eq("job_id", id).order("created_at"),
    supabase.from("job_totals").select("*").eq("job_id", id).maybeSingle(),
    j.plan_id ? supabase.from("plans").select("*").eq("id", j.plan_id).maybeSingle() : Promise.resolve({ data: null }),
    siteUrl(),
  ]);
  const teams = (ts ?? []) as Team[], team = teams.find((t) => t.id === j.team_id), addresses = (adr ?? []) as Address[], a = addresses.find((x) => x.id === j.address_id), plan = pl as Plan | null;
  const busy = teamBusy(j, teams, near ?? [], (ls ?? []) as Leave[], firm.travel_min);
  const left = total(j) - Number((tot as Totals | null)?.paid ?? 0), open = j.status === "talep" || j.status === "planli";
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?d=${day}`}>← Haftalık plan</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 30 }}><Link href={`/app/musteriler/${j.customer_id}`}>{customerName(j)}</Link> <StatusTag status={j.status} /></h1>
        <div className="btns" style={{ alignItems: "center" }}>
          <StatusButtons j={j} back={here} />
          {j.status === "planli" && <WaButton phone={j.customers?.phone} text={j.source === "online" ? confirmText(firm.name, j, site) : remindText(firm.name, j, site)} label={j.source === "online" ? "Onayı bildir" : "Hatırlat"} />}
          {j.status === "bitti" && <WaButton phone={j.customers?.phone} text={doneText(firm.name, j, left, site)} label={left > 0 ? "Ödeme iste" : "Teşekkür et"} />}
        </div>
      </div>
      <p style={{ marginTop: 0 }}><b>{fdate(day, true)}, {span(j.starts_at, j.minutes)}</b> · {j.title}{amount(j.qty, j.services?.unit) && `, ${amount(j.qty, j.services?.unit)}`} · {team?.name ?? "ekip atanmadı"}</p>
      {plan && <p className="muted">Periyodik iş: {rule(plan)}. Buradaki değişiklik yalnızca bu günü etkiler. <Link href="/app/periyodik">Hepsini değiştir</Link></p>}
      {j.status === "iptal" && j.cancelled_by === "musteri" && <p className="note warn">Müşteri kendi sayfasından iptal etti.</p>}
      <div className="cols">
        <div className="box">
          <h2>Adres</h2>
          <p style={{ margin: "0 0 6px" }}><b>{a?.label}</b>{a?.district && ` · ${a.district}`}{a?.size_note && ` · ${a.size_note}`}<br />{a?.address}</p>
          {a?.entry_note && <p style={{ margin: "0 0 6px" }}>Kapı / anahtar: <b>{a.entry_note}</b></p>}
          {a?.note && <p style={{ margin: "0 0 6px" }}>Dikkat: {a.note}</p>}
          {j.note && <p className="note" style={{ margin: "10px 0" }}>{j.note}</p>}
          {a && <a href={mapLink(a.district, a.address)} target="_blank" rel="noopener noreferrer">Haritada aç</a>}
          <p className="muted" style={{ marginTop: 14 }}>{SOURCE[j.source]}{j.started_at && ` · başladı ${hour(j.started_at)}`}{j.finished_at && ` · bitti ${stamp(j.finished_at)} (${dur(Math.max(1, Math.round((new Date(j.finished_at).getTime() - new Date(j.started_at!).getTime()) / 6e4)))})`}</p>
          {j.rating && <p>Müşteri puanı: <Stars n={j.rating} />{j.rating_note && <> “{j.rating_note}”</>}</p>}
        </div>
        <div className="box">
          <h2>Hesap</h2>
          <ul className="list">
            <li><span>{j.title}</span><b>{tl(j.price)}</b></li>
            {Number(j.extra) > 0 && <li><span>Ek iş{j.extra_note && `: ${j.extra_note}`}</span><b>{tl(j.extra)}</b></li>}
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
        <div className="box">
          <h2>Değiştir</h2>
          <form action={updateJob} key={JSON.stringify([j.starts_at, j.team_id, j.price, j.extra, j.note, j.title])}>
            <input type="hidden" name="id" value={id} />
            <div className="fields">
              <label>Gün<input type="date" name="day" required defaultValue={day} /></label>
              <label>Saat<input type="time" name="time" required defaultValue={hour(j.starts_at)} /></label>
              <label>Süre (saat)<input type="number" name="minutes" min={0.25} max={12} step="any" required defaultValue={j.minutes / 60} /></label>
              <label>Ekip<select name="team_id" defaultValue={j.team_id ?? ""}><option value="">Ekip yok</option>{teams.filter((t) => t.active || t.id === j.team_id).map((t) => <option key={t.id} value={t.id}>{t.name}{busy.get(t.id) && ` (${busy.get(t.id)})`}</option>)}</select></label>
              <label>Adres<select name="address_id" defaultValue={j.address_id}>{addresses.filter((x) => x.active || x.id === j.address_id).map((x) => <option key={x.id} value={x.id}>{x.label}{x.district && `, ${x.district}`}</option>)}</select></label>
              <label>İşin adı<input name="title" required maxLength={100} defaultValue={j.title} /></label>
              <label>Tutar (₺)<input type="number" name="price" min={0} step="0.01" required defaultValue={Number(j.price)} /></label>
              <label>Ek iş tutarı (₺)<input type="number" name="extra" min={0} step="0.01" defaultValue={Number(j.extra)} /></label>
              <label>Ek iş açıklaması<input name="extra_note" maxLength={100} defaultValue={j.extra_note ?? ""} placeholder="Ör. balkon, cam" /></label>
            </div>
            <label>İş notu (ekip görür)<input name="note" maxLength={300} defaultValue={j.note ?? ""} /></label>
            <button className="ghost">Değişikliği kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>Ekibin yanındaki “dolu” bilgisi işin şu anki saatine göredir.</p>
        </div>
      </div>
      <div className="btns">
        <Link className="btn ghost" href={`/d/${j.token}`} target="_blank">Müşterinin gördüğü sayfa</Link>
        {!j.plan_id && (
          <details><summary className="more">İşi sil</summary>
            <form action={deleteJob}><input type="hidden" name="id" value={id} /><p className="muted">Yanlış girilen kayıt için. Yapılmayan işi iptal etmen yeterli{day < today() && "; silersen geçmişten de kalkar"}.</p><button className="danger">Evet, kalıcı sil</button></form>
          </details>
        )}
      </div>
    </>
  );
}
