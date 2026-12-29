import Link from "next/link";
import { notFound } from "next/navigation";
import { SHOOT, requireStudio, type Shoot, type Stats, type Totals } from "@/lib/studio";
import { PAYKIND, UUID, hour, localDate, tl, today, ydate } from "@/lib/util";
import { addPayment, deleteCustomer, deletePayment, updateCustomer } from "../../actions";
import Flash from "../../Flash";
import { StatusTag, WaButton } from "../../parts";

export default async function Musteri({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, owner, studio } = await requireStudio();
  const [{ data: c }, { data: ss }, { data: pays }, { data: st }, { data: tt }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("shoots").select(SHOOT).eq("customer_id", id).order("starts_at", { ascending: false }),
    supabase.from("payments").select("*").eq("customer_id", id).order("date", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("customer_stats").select("*").eq("customer_id", id).maybeSingle(),
    supabase.from("shoot_totals").select("*").eq("customer_id", id),
  ]);
  if (!c) notFound();
  const here = `/app/musteriler/${id}`, x = st as Stats | null, shoots = (ss ?? []) as Shoot[], tot = new Map(((tt ?? []) as Totals[]).map((y) => [y.shoot_id, y])), title = new Map(shoots.map((y) => [y.id, y.title]));
  const balance = Number(x?.balance ?? 0), first = c.name.split(" ")[0];
  const debt = `Merhaba ${first}, çekimleriniz için kalan hesabınız ${tl(balance)}.${studio.payment_note ? " " + studio.payment_note : ""} ${studio.name}`;
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/musteriler">← Müşteriler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 30 }}>{c.name}{c.partner && ` ve ${c.partner}`}</h1>
        <div className="btns" style={{ alignItems: "center" }}>
          <Link className="btn" href={`/app/yeni?c=${id}`}>+ Çekim ekle</Link>
          <WaButton phone={c.phone} text={balance > 0 ? debt : `Merhaba ${first}, `} label={balance > 0 ? "Hesabı gönder" : "WhatsApp yaz"} />
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Çekim</span><b>{x?.shoots ?? 0}</b><span>{x?.next_shoot ? `sıradaki ${ydate(localDate(x.next_shoot))}` : "planlı çekim yok"}</span></div>
        <div className="kpi"><span>Çekilen işlerin tutarı</span><b>{tl(x?.billed)}</b></div>
        <div className="kpi"><span>Ödenen</span><b>{tl(x?.paid)}</b></div>
        <div className="kpi"><span>{balance >= 0 ? "Borç" : "Avans"}</span><b style={{ color: balance > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(balance))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Çekimler</h2>
          <ul className="list">{shoots.map((y) => <li key={y.id}><span><Link href={`/app/cekim/${y.id}`}><b>{y.title}</b></Link> <span className="muted">{ydate(localDate(y.starts_at))} {hour(y.starts_at)}{y.place && ` · ${y.place}`}</span><br /><StatusTag x={y} /> {y.share_ok && <span className="tag g">paylaşım izni var</span>}</span><span>{tl(tot.get(y.id)?.total)}{Number(tot.get(y.id)?.due) > 0 && y.status !== "iptal" && <span className="muted"> · {tl(tot.get(y.id)!.due)} kaldı</span>}</span></li>)}{!shoots.length && <li className="muted">Henüz çekim yok</li>}</ul>
        </div>
        <div className="box">
          <h2>Ödemeler ve borç</h2>
          <form action={addPayment} key={(pays ?? []).length + String(balance)}>
            <input type="hidden" name="customer_id" value={id} /><input type="hidden" name="back" value={here} />
            <div className="fields" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))" }}>
              <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required defaultValue={balance > 0 ? balance : undefined} /></label>
              <label>Tür<select name="kind"><option value="odeme">Ödeme</option><option value="kapora">Kapora</option><option value="iade">Müşteriye iade</option></select></label>
              <label>Yöntem<select name="method"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
              <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            </div>
            <button>Kaydet</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => (
              <li key={p.id}><span>{ydate(p.date)} · {PAYKIND[p.kind]} · {p.method}{p.shoot_id && <span className="muted"> · {title.get(p.shoot_id)}</span>}</span>
                <span><b>{p.kind === "iade" && "−"}{tl(p.amount)}</b> <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>
            ))}
          </ul>
          <p className="muted">Borç: çekilen işlerin tutarı eksi alınan ödemeler. Planlı çekim borç sayılmaz; kapora o güne kadar avans görünür.</p>
        </div>
        <div className="box">
          <h2>Bilgiler</h2>
          <form action={updateCustomer} key={JSON.stringify(c)}>
            <input type="hidden" name="id" value={id} />
            <label>Ad soyad<input name="name" defaultValue={c.name} required minLength={2} maxLength={100} /></label>
            <label>Telefon<input name="phone" type="tel" maxLength={30} defaultValue={c.phone ?? ""} /></label>
            <label>Eşi / nişanlısı<input name="partner" maxLength={100} defaultValue={c.partner ?? ""} /></label>
            <label>E-posta<input name="email" type="email" maxLength={200} defaultValue={c.email ?? ""} /></label>
            <label>Not (sağlık bilgisi yazma)<input name="note" maxLength={500} defaultValue={c.note ?? ""} /></label>
            <label className="check"><input type="checkbox" name="consent" defaultChecked={!!c.consent_at} /><span>Aydınlatıldı, WhatsApp ile yazılabilir</span></label>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>İzin kaydı: {c.consent_at ? new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "yok"}{c.source === "online" && " (online formdan)"}</p>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Müşteri isterse verilerini kendisine verebilir (m.11) veya silme talebinde tamamen silebilirsin. Kalıcı silmeyi yalnızca stüdyo sahibi yapabilir. Fotoğraf dosyaları FotoPlan’da durmaz; Drive ya da bilgisayarındaki kopyaları ayrıca silmelisin.</p>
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
