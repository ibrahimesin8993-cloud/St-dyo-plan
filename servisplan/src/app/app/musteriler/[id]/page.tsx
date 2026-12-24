import Link from "next/link";
import { notFound } from "next/navigation";
import { requireShop } from "@/lib/shop";
import { fdate, km, localDate, localTime, tl, today } from "@/lib/util";
import { addPayment, deleteClient, deletePayment, updateClient } from "../../actions";
import Flash from "../../Flash";
import { Plate, StatusTag, WaButton, WoTag } from "../../parts";

export default async function Musteri({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m: msg } = await searchParams;
  const { supabase } = await requireShop();
  const [{ data: c }, { data: vehicles }, { data: orders }, { data: appts }, { data: pays }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("vehicles").select("*").eq("client_id", id).order("plate"),
    supabase.from("work_order_totals").select("*").eq("client_id", id).order("no", { ascending: false }),
    supabase.from("appointments").select("*").eq("client_id", id).order("starts_at", { ascending: false }).limit(30),
    supabase.from("payments").select("*").eq("client_id", id).order("date", { ascending: false }),
  ]);
  if (!c) notFound();
  const here = `/app/musteriler/${id}`;
  const plate = new Map((vehicles ?? []).map((v) => [v.id, v.plate]));
  const charged = (orders ?? []).filter((o) => o.status === "teslim").reduce((s, o) => s + Number(o.total), 0);
  const paid = (pays ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const bal = charged - paid;
  return (
    <>
      <Flash m={msg} />
      <p><Link href="/app/musteriler">← Müşteriler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{c.name}{c.company && <span className="tag" style={{ marginLeft: 8, fontSize: 13 }}>şirket</span>}</h1>
        <div className="btns">
          <Link className="btn" href={`/app/is-emirleri?yeni=1&c=${id}`}>+ İş emri</Link>
          <Link className="btn ghost" href={`/app/takvim?c=${id}`}>+ Randevu</Link>
          <WaButton phone={c.phone} text={`Merhaba ${c.name.split(" ")[0]}, `} label="WhatsApp yaz" />
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Araç</span><b>{vehicles?.length ?? 0}</b></div>
        <div className="kpi"><span>Servis</span><b>{(orders ?? []).filter((o) => o.status === "teslim").length}</b></div>
        <div className="kpi"><span>Toplam ödenen</span><b>{tl(paid)}</b></div>
        <div className="kpi"><span>{bal >= 0 ? "Borç" : "Avans"}</span><b style={{ color: bal > 0.5 ? "var(--bad)" : undefined }}>{tl(Math.abs(bal))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Araçlar</h2>
            <Link className="btn ghost" href={`/app/araclar?c=${id}`}>+ Araç</Link>
          </div>
          <ul className="list">
            {(vehicles ?? []).map((v) => (
              <li key={v.id}>
                <span><Plate p={v.plate} id={v.id} /> {[v.brand, v.model, v.year].filter(Boolean).join(" ")}</span>
                <span className="muted">{km(v.km)}</span>
              </li>
            ))}
            {!vehicles?.length && <li className="muted">Kayıtlı araç yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>İş emirleri</h2>
          <ul className="list">
            {(orders ?? []).map((o) => (
              <li key={o.id}>
                <span><Link href={`/app/is-emirleri/${o.id}`}>#{o.no} · {fdate(localDate(o.opened_at))}</Link> <Plate p={plate.get(o.vehicle_id)} /></span>
                <span>{tl(o.total)} <WoTag status={o.status} /></span>
              </li>
            ))}
            {!orders?.length && <li className="muted">Henüz iş emri yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Ödemeler</h2>
          <form action={addPayment} className="grid">
            <input type="hidden" name="client_id" value={id} />
            <input type="hidden" name="back" value={here} />
            <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required defaultValue={bal > 0.5 ? Math.round(bal * 100) / 100 : undefined} /></label>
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
          <h2>Randevular</h2>
          <ul className="list">
            {(appts ?? []).map((x) => (
              <li key={x.id}>
                <Link href={`/app/randevu/${x.id}`}>{fdate(localDate(x.starts_at))} {localTime(x.starts_at)} · {x.title}</Link>
                <StatusTag status={x.status} />
              </li>
            ))}
            {!appts?.length && <li className="muted">Henüz randevu yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Bilgiler</h2>
          <form action={updateClient}>
            <input type="hidden" name="id" value={id} />
            <label>Ad soyad / unvan<input name="name" defaultValue={c.name} required /></label>
            <label>Telefon<input name="phone" type="tel" defaultValue={c.phone ?? ""} /></label>
            <label>E-posta<input name="email" type="email" defaultValue={c.email ?? ""} /></label>
            <label>VKN / TCKN<input name="tax_no" inputMode="numeric" maxLength={11} defaultValue={c.tax_no ?? ""} /></label>
            <label>Not<input name="note" defaultValue={c.note ?? ""} /></label>
            <label className="check"><input type="checkbox" name="company" defaultChecked={c.company} /><span>Şirket / filo</span></label>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>
            Aydınlatma ve iletişim izni: {c.consent_at ? new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "kayıtlı değil"}
            {c.source === "online" && " (online randevu formundan)"}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Müşteri isterse verilerini kendisine verebilir (m.11) ya da silme talebinde tüm kayıtlarını silebilirsin. Fatura ve muhasebe kayıtlarını yasal saklama süresi boyunca muhasebe programında tutmayı unutma.</p>
        <div className="btns" style={{ alignItems: "end" }}>
          <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
          <form action={deleteClient} className="btns" style={{ alignItems: "end" }}>
            <input type="hidden" name="id" value={id} />
            <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
            <button className="danger">Müşteriyi, araçlarını ve tüm kayıtlarını kalıcı sil</button>
          </form>
        </div>
      </div>
    </>
  );
}
