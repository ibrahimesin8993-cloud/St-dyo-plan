import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCenter, packageUsage, type Pkg } from "@/lib/center";
import { age, fdate, localDate, localTime, tl, today } from "@/lib/util";
import {
  addPackage, addPayment, deleteCustomer, deletePackage, deletePayment, saveSkin, updateCustomer,
} from "../../actions";
import Flash from "../../Flash";
import { StatusTag, WaButton } from "../../parts";
import PackageForm from "./PackageForm";
import { NoteForm, NoteView, stamp, type Note } from "../../notes";

const SKIN: Record<string, string> = {
  I: "I · çok açık, hep yanar", II: "II · açık, kolay yanar", III: "III · orta, bazen yanar",
  IV: "IV · buğday, az yanar", V: "V · esmer, nadiren yanar", VI: "VI · koyu, yanmaz",
};

export default async function Musteri({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m: msg } = await searchParams;
  const { supabase, expert } = await requireCenter();
  const none = Promise.resolve({ data: null });
  const [{ data: c }, { data: appts }, { data: pays }, { data: pkgs }, { data: services }, { data: notes }, { data: skin }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("appointments").select("*").eq("customer_id", id).order("starts_at", { ascending: false }),
    supabase.from("payments").select("*").eq("customer_id", id).order("date", { ascending: false }),
    supabase.from("packages").select("*").eq("customer_id", id).order("sold_on", { ascending: false }),
    supabase.from("services").select("id,name,price,package_sessions,package_price").eq("active", true).order("name"),
    expert ? supabase.from("treatment_notes").select("*").eq("customer_id", id).order("created_at", { ascending: false }) : none,
    expert ? supabase.from("skin_profiles").select("*").eq("customer_id", id).maybeSingle() : none,
  ]);
  if (!c) notFound();
  const here = `/app/musteriler/${id}`;
  const list = appts ?? [];
  const usage = packageUsage((pkgs ?? []) as Pkg[], list);
  const charged = list.filter((a) => a.status === "geldi").reduce((s, a) => s + Number(a.price), 0) + usage.reduce((s, p) => s + Number(p.price), 0);
  const paid = (pays ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const bal = charged - paid;
  const a = age(c.birth_date);
  const pkName = new Map(usage.map((p) => [p.id, p.name]));
  return (
    <>
      <Flash m={msg} />
      <p><Link href="/app/musteriler">← Müşteriler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{c.name}{a != null && <span className="muted" style={{ fontSize: 18 }}> · {a} yaş</span>}</h1>
        <div className="btns">
          <Link className="btn" href={`/app/takvim?c=${id}`}>+ Randevu ver</Link>
          <WaButton phone={c.phone} text={`Merhaba ${c.name.split(" ")[0]}, `} label="WhatsApp yaz" />
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Gelinen seans</span><b>{list.filter((x) => x.status === "geldi").length}</b></div>
        <div className="kpi"><span>Gelmedi</span><b>{list.filter((x) => x.status === "gelmedi").length}</b></div>
        <div className="kpi"><span>Toplam ödenen</span><b>{tl(paid)}</b></div>
        <div className="kpi"><span>{bal >= 0 ? "Borç" : "Avans"}</span><b style={{ color: bal > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(bal))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Seans paketleri</h2>
          {usage.map((p) => (
            <div key={p.id} className="pk">
              <div className="row" style={{ margin: 0 }}>
                <b>{p.name}</b>
                <span className={p.left ? "tag" : "tag g"}>{p.left ? `${p.left} seans kaldı` : "tamamlandı"}</span>
              </div>
              <div className="dots" aria-label={`${p.total_sessions} seansın ${p.used} tanesi yapıldı`}>
                {Array.from({ length: p.total_sessions }, (_, i) => <i key={i} className={i < p.used ? "u" : i < p.used + p.booked ? "b" : ""} />)}
              </div>
              <p className="muted" style={{ margin: "6px 0 0" }}>
                {p.used}/{p.total_sessions} yapıldı{p.booked ? ` · ${p.booked} randevu planlı` : ""} · {tl(p.price)} · {fdate(p.sold_on)}
                {p.used === 0 && p.booked === 0 && (
                  <form action={deletePackage} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>
                )}
              </p>
            </div>
          ))}
          {!usage.length && <p className="muted">Paket yok. Lazer, cilt bakımı gibi seanslı işlemler için paket sat.</p>}
          <details>
            <summary className="btn ghost" style={{ marginTop: 6 }}>+ Paket sat</summary>
            <PackageForm
              action={addPackage} customerId={id} back={here}
              services={(services ?? []).map((s) => ({ id: s.id, name: s.name, price: Number(s.price), package_sessions: s.package_sessions, package_price: s.package_price == null ? null : Number(s.package_price) }))}
            />
          </details>
        </div>
        {expert && (
          <div className="box notes">
            <h2>Cilt profili <span className="lock">🔒 yalnızca uzman görür</span></h2>
            <form action={saveSkin}>
              <input type="hidden" name="customer_id" value={id} />
              <input type="hidden" name="back" value={here} />
              <label>Cilt tipi (Fitzpatrick)
                <select name="skin_type" defaultValue={skin?.skin_type ?? ""}>
                  <option value="">Belirtilmedi</option>
                  {Object.entries(SKIN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label>Dikkat edilecekler<textarea name="cautions" defaultValue={skin?.cautions ?? ""} style={{ minHeight: 70 }} placeholder="Alerji, kullandığı ilaç / krem, hassasiyet, hamilelik vb." /></label>
              <button className="ghost">Kaydet</button>
            </form>
          </div>
        )}
        {expert && (
          <div className="box notes">
            <h2>Uygulama notları <span className="lock">🔒 yalnızca uzman görür</span></h2>
            <NoteForm customerId={id} back={here} />
            {((notes ?? []) as Note[]).map((n) => <NoteView key={n.id} n={n} back={here} />)}
          </div>
        )}
        <div className="box">
          <h2>Randevular</h2>
          <ul className="list">
            {list.map((x) => (
              <li key={x.id}>
                <Link href={`/app/randevu/${x.id}`}>{fdate(localDate(x.starts_at))} {localTime(x.starts_at)} · {x.title}</Link>
                <span>{x.package_id ? <span className="tag">paket</span> : tl(x.price)} <StatusTag status={x.status} /></span>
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
            {usage.length > 0 && (
              <label>Paket<select name="package_id"><option value="">Genel</option>{usage.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            )}
            <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            <button>Ödeme al</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => (
              <li key={p.id}>
                <span>{fdate(p.date)} · {p.method}{p.package_id && pkName.get(p.package_id) ? ` · ${pkName.get(p.package_id)}` : ""}</span>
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
            <label>E-posta<input name="email" type="email" defaultValue={c.email ?? ""} /></label>
            <label>Doğum tarihi<input name="birth_date" type="date" defaultValue={c.birth_date ?? ""} /></label>
            <label>İdari not<input name="note" defaultValue={c.note ?? ""} /></label>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>
            Açık rıza: {c.consent_at ? stamp(c.consent_at) : "kayıtlı değil"}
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
