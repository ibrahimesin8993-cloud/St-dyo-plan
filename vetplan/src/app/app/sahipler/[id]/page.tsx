import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClinic, SPECIES, SPECIES_ICON, type Pet } from "@/lib/clinic";
import { age, fdate, localDate, localTime, tl, today } from "@/lib/util";
import { addPayment, addPet, deleteClient, deletePayment, updateClient } from "../../actions";
import Flash from "../../Flash";
import PetFields from "../../PetFields";
import { StatusTag, WaButton } from "../../parts";

export default async function Sahip({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m: msg } = await searchParams;
  const { supabase } = await requireClinic();
  const [{ data: c }, { data: pets }, { data: appts }, { data: pays }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("pets").select("*").eq("client_id", id).order("deceased").order("name"),
    supabase.from("appointments").select("*").eq("client_id", id).order("starts_at", { ascending: false }),
    supabase.from("payments").select("*").eq("client_id", id).order("date", { ascending: false }),
  ]);
  if (!c) notFound();
  const here = `/app/sahipler/${id}`;
  const list = appts ?? [];
  const pl = (pets ?? []) as Pet[];
  const pn = new Map(pl.map((p) => [p.id, p.name]));
  const charged = list.filter((a) => a.status === "geldi").reduce((s, a) => s + Number(a.price), 0);
  const paid = (pays ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const bal = charged - paid;
  return (
    <>
      <Flash m={msg} />
      <p><Link href="/app/sahipler">← Hasta sahipleri</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{c.name}</h1>
        <div className="btns">
          <WaButton phone={c.phone} text={`Merhaba ${c.name.split(" ")[0]}, `} label="WhatsApp yaz" />
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Hayvan</span><b>{pl.filter((p) => !p.deceased).length}</b></div>
        <div className="kpi"><span>Ziyaret</span><b>{list.filter((x) => x.status === "geldi").length}</b></div>
        <div className="kpi"><span>Toplam ödenen</span><b>{tl(paid)}</b></div>
        <div className="kpi"><span>{bal >= 0 ? "Borç" : "Avans"}</span><b style={{ color: bal > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(bal))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Hayvanları</h2>
          <ul className="list">
            {pl.map((p) => (
              <li key={p.id} style={p.deceased ? { opacity: 0.55 } : undefined}>
                <span>
                  <Link href={`/app/hayvanlar/${p.id}`}><b>{SPECIES_ICON[p.species]} {p.name}</b></Link>{" "}
                  <span className="muted">· {SPECIES[p.species]}{p.breed ? `, ${p.breed}` : ""}{age(p.birth_date) ? `, ${age(p.birth_date)}` : ""}{p.deceased ? " · öldü" : ""}</span>
                  {p.note && <span className="tag w" style={{ marginLeft: 6 }}>⚠ {p.note}</span>}
                </span>
                {!p.deceased && <Link className="btn ghost" style={{ minHeight: 36, padding: "6px 12px" }} href={`/app/takvim?p=${p.id}`}>+ Randevu</Link>}
              </li>
            ))}
            {!pl.length && <li className="muted">Henüz hayvan eklenmedi.</li>}
          </ul>
          <details className="add" style={{ marginTop: 12 }}>
            <summary className="btn ghost">+ Hayvan ekle</summary>
            <form action={addPet}>
              <input type="hidden" name="client_id" value={id} />
              <input type="hidden" name="back" value={here} />
              <PetFields />
              <button>Hayvanı ekle</button>
            </form>
          </details>
        </div>
        <div className="box">
          <h2>Ödemeler</h2>
          <form action={addPayment} className="grid">
            <input type="hidden" name="client_id" value={id} />
            <input type="hidden" name="back" value={here} />
            <label>Tutar (₺)<input type="number" name="amount" min={1} required defaultValue={bal > 0 ? bal : undefined} /></label>
            <label>Yöntem<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            <label>Açıklama<input name="note" placeholder="Ör. mama, ilaç" /></label>
            <button>Ödeme al</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => (
              <li key={p.id}>
                <span>{fdate(p.date)} · {p.method}{p.note ? ` · ${p.note}` : ""}</span>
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
            {list.map((x) => (
              <li key={x.id}>
                <Link href={`/app/randevu/${x.id}`}>{fdate(localDate(x.starts_at))} {localTime(x.starts_at)} · {pn.get(x.pet_id) ?? ""} · {x.title}</Link>
                <span>{tl(x.price)} <StatusTag status={x.status} /></span>
              </li>
            ))}
            {!list.length && <li className="muted">Henüz randevu yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Sahip bilgileri</h2>
          <form action={updateClient}>
            <input type="hidden" name="id" value={id} />
            <label>Ad soyad<input name="name" defaultValue={c.name} required /></label>
            <label>Telefon<input name="phone" type="tel" defaultValue={c.phone ?? ""} /></label>
            <label>E-posta<input name="email" type="email" defaultValue={c.email ?? ""} /></label>
            <label>Adres<input name="address" defaultValue={c.address ?? ""} /></label>
            <label>Not<input name="note" defaultValue={c.note ?? ""} /></label>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>
            İletişim izni: {c.consent_at ? new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "kayıtlı değil"}
            {c.source === "online" && " (online randevu formundan)"}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Hayvan sahibi isterse tüm verilerini kendisine verebilir (KVKK m.11) veya silme talebinde sahibi, hayvanlarını ve tüm kayıtlarını kalıcı olarak silebilirsin.</p>
        <div className="btns" style={{ alignItems: "end" }}>
          <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
          <form action={deleteClient} className="btns" style={{ alignItems: "end" }}>
            <input type="hidden" name="id" value={id} />
            <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
            <button className="danger">Sahibi ve tüm kayıtlarını kalıcı sil</button>
          </form>
        </div>
      </div>
    </>
  );
}
