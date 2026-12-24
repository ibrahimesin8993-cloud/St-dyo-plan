import Link from "next/link";
import { notFound } from "next/navigation";
import { loyalty, requireSalon } from "@/lib/salon";
import { fdate, localDate, localTime, tl, today } from "@/lib/util";
import { addPayment, deleteCustomer, deletePayment, updateCustomer } from "../../actions";
import Flash from "../../Flash";
import { StatusTag, WaButton } from "../../parts";

export default async function Musteri({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m: msg } = await searchParams;
  const { supabase, salon } = await requireSalon();
  const [{ data: c }, { data: appts }, { data: pays }, { data: staff }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("appointments").select("*").eq("customer_id", id).order("starts_at", { ascending: false }),
    supabase.from("payments").select("*").eq("customer_id", id).order("date", { ascending: false }),
    supabase.from("staff").select("id,name"),
  ]);
  if (!c) notFound();
  const st = new Map((staff ?? []).map((p) => [p.id, p.name as string]));
  const here = `/app/musteriler/${id}`;
  const list = appts ?? [];
  const visits = list.filter((a) => a.status === "geldi");
  const charged = visits.reduce((s, a) => s + Number(a.price), 0);
  const paid = (pays ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const bal = charged - paid;
  const loy = loyalty(salon.loyalty_every, visits);
  const fav = [...visits.reduce((mp, a) => mp.set(a.staff_id, (mp.get(a.staff_id) || 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0];
  return (
    <>
      <Flash m={msg} />
      <p><Link href="/app/musteriler">← Müşteriler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{c.name}</h1>
        <div className="btns">
          <Link className="btn" href={`/app/takvim?c=${id}${fav ? `&s=${fav[0]}` : ""}`}>+ Randevu ver</Link>
          <WaButton phone={c.phone} text={`Merhaba ${c.name.split(" ")[0]}, `} label="WhatsApp yaz" />
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Ziyaret</span><b>{visits.length}</b></div>
        <div className="kpi"><span>Toplam harcama</span><b>{tl(charged)}</b></div>
        <div className="kpi"><span>Gelmedi</span><b>{list.filter((x) => x.status === "gelmedi").length}</b></div>
        <div className="kpi"><span>{bal >= 0 ? "Borç" : "Avans"}</span><b style={{ color: bal > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(bal))}</b></div>
      </div>
      <div className="grid2">
        {loy && (
          <div className="box">
            <h2>Sadakat kartı</h2>
            <div className="stamps" aria-label={`${loy.progress} / ${loy.every}`}>
              {Array.from({ length: loy.every }, (_, i) => <i key={i} className={i < loy.progress ? "on" : ""} />)}
            </div>
            <p style={{ margin: 0 }}>
              {loy.available > 0
                ? <><b>{loy.available} hediye hakkı var:</b> {salon.loyalty_reward}. Randevu verirken &quot;Sadakat hediyesi&quot; kutusunu işaretle.</>
                : <>Hediyeye <b>{loy.every - loy.progress} ziyaret</b> kaldı ({salon.loyalty_reward}).</>}
            </p>
            {loy.used > 0 && <p className="muted">Şimdiye kadar {loy.used} hediye kullandı.</p>}
          </div>
        )}
        <div className="box">
          <h2>Randevular</h2>
          <ul className="list">
            {list.map((x) => (
              <li key={x.id}>
                <Link href={`/app/randevu/${x.id}`}>{fdate(localDate(x.starts_at))} {localTime(x.starts_at)} · {x.title} · {st.get(x.staff_id)}</Link>
                <span>{x.reward ? "hediye" : tl(x.price)} <StatusTag status={x.status} /></span>
              </li>
            ))}
            {!list.length && <li className="muted">Henüz randevu yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Ödemeler</h2>
          <form action={addPayment} className="grid">
            <input type="hidden" name="customer_id" value={id} />
            <input type="hidden" name="back" value={here} />
            <label>Tutar (₺)<input type="number" name="amount" min={1} required defaultValue={bal > 0 ? bal : undefined} /></label>
            <label>Yöntem<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            <button>Ödeme al</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => (
              <li key={p.id}>
                <span>{fdate(p.date)} · {p.method}</span>
                <span><b>{tl(p.amount)}</b>
                  <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="box">
          <h2>Bilgiler</h2>
          <form action={updateCustomer}>
            <input type="hidden" name="id" value={id} />
            <label>Ad soyad<input name="name" defaultValue={c.name} required /></label>
            <label>Telefon<input name="phone" type="tel" defaultValue={c.phone ?? ""} /></label>
            <label>Doğum günü<input name="birth_date" type="date" defaultValue={c.birth_date ?? ""} /></label>
            <label>Tercih / renk formülü notu<input name="note" defaultValue={c.note ?? ""} /></label>
            <p className="muted" style={{ marginTop: -4 }}>Bu nota alerji, hastalık gibi sağlık bilgisi yazma.</p>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>
            KVKK bilgilendirme: {c.consent_at ? new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "kayıtlı değil"}
            {c.source === "online" && " (online randevu formundan)"}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Müşteri isterse verilerini kendisine verebilir (m.11) veya silme talebinde tamamen silebilirsin.</p>
        <div className="btns" style={{ alignItems: "end" }}>
          <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
          <form action={deleteCustomer} className="btns" style={{ alignItems: "end" }}>
            <input type="hidden" name="id" value={id} />
            <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
            <button className="danger">Müşteriyi ve tüm kayıtlarını kalıcı sil</button>
          </form>
        </div>
      </div>
    </>
  );
}
