import Link from "next/link";
import { notFound } from "next/navigation";
import { requireVenue } from "@/lib/venue";
import { DAYS, fdate, hhmm, localDate, localTime, tl, today } from "@/lib/util";
import { addPayment, deleteCustomer, deletePayment, updateCustomer } from "../../actions";
import Flash from "../../Flash";
import { StatusTag, WaButton } from "../../parts";

export default async function Musteri({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m: msg } = await searchParams;
  const { supabase, owner } = await requireVenue();
  const [{ data: c }, { data: books }, { data: pays }, { data: bal }, { data: subs }, { data: fields }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("bookings").select("*").eq("customer_id", id).order("starts_at", { ascending: false }),
    supabase.from("payments").select("*").eq("customer_id", id).order("date", { ascending: false }),
    supabase.from("customer_balance").select("*").eq("customer_id", id).maybeSingle(),
    supabase.from("subscriptions").select("*").eq("customer_id", id).eq("active", true),
    supabase.from("fields").select("id,name"),
  ]);
  if (!c) notFound();
  const here = `/app/musteriler/${id}`;
  const fn = new Map((fields ?? []).map((f) => [f.id, f.name]));
  const list = books ?? [];
  const balance = Number(bal?.balance ?? 0);
  const paid = Number(bal?.paid ?? 0);
  return (
    <>
      <Flash m={msg} />
      <p><Link href="/app/musteriler">← Müşteriler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{c.name}{c.team && <span className="muted" style={{ fontSize: 18 }}> · {c.team}</span>}</h1>
        <div className="btns">
          <Link className="btn" href={`/app/takvim?c=${id}`}>+ Rezervasyon</Link>
          <WaButton phone={c.phone} text={`Merhaba ${c.name.split(" ")[0]}, `} label="WhatsApp yaz" />
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Oynanan maç</span><b>{list.filter((x) => x.status === "geldi").length}</b></div>
        <div className="kpi"><span>Gelmedi</span><b>{list.filter((x) => x.status === "gelmedi").length}</b></div>
        <div className="kpi"><span>Toplam ödenen</span><b>{tl(paid)}</b></div>
        <div className="kpi"><span>{balance >= 0 ? "Borç" : "Avans"}</span><b style={{ color: balance > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(balance))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Rezervasyonlar</h2>
          {(subs ?? []).map((s) => (
            <p key={s.id} className="note" style={{ marginBottom: 8 }}>Abonman: her {DAYS[s.weekday]} {hhmm(s.start_time)} · {fn.get(s.field_id)} · {tl(s.price)} <Link href="/app/abonmanlar">yönet</Link></p>
          ))}
          <ul className="list">
            {list.slice(0, 30).map((x) => (
              <li key={x.id}>
                <Link href={`/app/rezervasyon/${x.id}`}>{fdate(localDate(x.starts_at))} {localTime(x.starts_at)} · {fn.get(x.field_id)}</Link>
                <span>{tl(x.price)} <StatusTag status={x.status} /></span>
              </li>
            ))}
            {!list.length && <li className="muted">Henüz rezervasyon yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Ödemeler</h2>
          <form action={addPayment} className="grid">
            <input type="hidden" name="customer_id" value={id} />
            <input type="hidden" name="back" value={here} />
            <label>Tutar (₺)<input type="number" name="amount" min={1} required defaultValue={balance > 0 ? balance : undefined} /></label>
            <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            <button>Ödeme al</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => (
              <li key={p.id}>
                <span>{fdate(p.date)} · {p.kind === "kapora" ? "Kapora" : "Ücret"} · {p.method}</span>
                <span><b>{tl(p.amount)}</b>
                  <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>
                </span>
              </li>
            ))}
          </ul>
          <p className="muted">Bakiye: gelinen maçların ücreti + gelinmeyen maçta yanan kapora − ödemeler.</p>
        </div>
        <div className="box">
          <h2>Bilgiler</h2>
          <form action={updateCustomer}>
            <input type="hidden" name="id" value={id} />
            <label>Ad soyad<input name="name" defaultValue={c.name} required /></label>
            <label>Telefon<input name="phone" type="tel" defaultValue={c.phone ?? ""} /></label>
            <label>Takım adı<input name="team" defaultValue={c.team ?? ""} /></label>
            <label>E-posta<input name="email" type="email" defaultValue={c.email ?? ""} /></label>
            <label>Not<input name="note" defaultValue={c.note ?? ""} /></label>
            <label className="check"><input type="checkbox" name="consent" defaultChecked={!!c.consent_at} /><span>Aydınlatıldı, WhatsApp hatırlatma izni var</span></label>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>
            İzin kaydı: {c.consent_at ? new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "yok"}
            {c.source === "online" && " (online rezervasyon formundan)"}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Müşteri isterse verilerini kendisine verebilir (m.11) veya silme talebinde tamamen silebilirsin. Kalıcı silmeyi yalnızca işletme sahibi yapabilir.</p>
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
