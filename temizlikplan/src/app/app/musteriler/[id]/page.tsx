import Link from "next/link";
import { notFound } from "next/navigation";
import { JOB, requireFirm, type Address, type Job, type Plan, type Stats, type Team } from "@/lib/firm";
import { PAYKIND, UUID, fdate, localDate, mapLink, rule, tl, today } from "@/lib/util";
import { addPayment, deleteCustomer, deletePayment, saveAddress, updateCustomer } from "../../actions";
import Flash from "../../Flash";
import { StatusTag, WaButton, total } from "../../parts";
import { AddressFields } from "../../yeni/JobForm";

export default async function Musteri({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, owner, firm } = await requireFirm();
  const [{ data: c }, { data: js }, { data: pays }, { data: st }, { data: as }, { data: ps }, { data: ts }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("jobs").select(JOB).eq("customer_id", id).order("starts_at", { ascending: false }).limit(200),
    supabase.from("payments").select("*").eq("customer_id", id).order("date", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("customer_stats").select("*").eq("customer_id", id).maybeSingle(),
    supabase.from("addresses").select("*").eq("customer_id", id).order("active", { ascending: false }).order("created_at"),
    supabase.from("plans").select("*").eq("customer_id", id).eq("active", true),
    supabase.from("teams").select("id,name"),
  ]);
  if (!c) notFound();
  const here = `/app/musteriler/${id}`, x = st as Stats | null, jobs = (js ?? []) as Job[], addresses = (as ?? []) as Address[], plans = (ps ?? []) as Plan[], team = new Map(((ts ?? []) as Team[]).map((t) => [t.id, t.name]));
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
          <Link className="btn" href={`/app/yeni?c=${id}`}>+ İş ekle</Link>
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
              <summary><b>{a.label}</b> <span className="muted">{[a.district, a.size_note].filter(Boolean).join(" · ")}</span> {!a.active && <span className="tag r">kapalı</span>}<br /><span className="muted">{a.address}</span></summary>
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
          <h2>İşler</h2>
          {plans.map((p) => <p key={p.id} className="note" style={{ marginBottom: 8 }}>{p.title}: {rule(p)}, her gidiş {tl(p.price)}. <Link href="/app/periyodik">Değiştir</Link></p>)}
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
