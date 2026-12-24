import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOffice, type Agent, type Customer, type Demand, type Match, type Viewing } from "@/lib/office";
import { DEMAND, INTEREST, KIND, LISTING, OFFER, ROOMS, TYPE, VIEWING, place, priceOf, specs, wants, when } from "@/lib/util";
import { deleteCustomer, renewLink, saveCustomer, saveDemand, setDemandStatus, setOffer } from "../../actions";
import Flash from "../../Flash";
import { AgentSelect, Fit, OfferButton, Tag, WaButton, hi, msg, siteUrl } from "../../parts";

type Offer = { id: string; listing_id: string; status: string; listings: { title: string; status: string } | null };
type V = Viewing & { listings: { title: string } | null };
type Own = { listing_id: string; listings: { no: number; title: string; status: string } | null };

function DemandForm({ customer, d }: { customer: string; d?: Demand }) {
  return (
    <form action={saveDemand}>
      <input type="hidden" name="customer_id" value={customer} />
      {d && <input type="hidden" name="id" value={d.id} />}
      <div className="fields">
        <label>Ne arıyor<select name="kind" defaultValue={d?.kind}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Taşınmaz<select name="type" defaultValue={d ? d.type ?? "" : "daire"}><option value="">Fark etmez</option>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>En çok (₺)<input name="max_price" type="number" min={1} step="0.01" defaultValue={d?.max_price ?? ""} /></label>
        <label>En az (₺)<input name="min_price" type="number" min={0} step="0.01" defaultValue={d?.min_price ?? ""} /></label>
        <label>En az m²<input name="min_m2" type="number" min={1} defaultValue={d?.min_m2 ?? ""} /></label>
        <label>Bölgeler<input name="areas" defaultValue={d?.areas.join(", ")} placeholder="Moda, Fenerbahçe, Üsküdar" /></label>
      </div>
      <p className="muted" style={{ margin: "0 0 10px" }}>Bölgeleri virgülle ayır; il, ilçe ya da mahalle yazabilirsin. Boş bırakırsan her yer uyar.</p>
      <fieldset className="opts"><legend>Oda sayısı (hiçbiri seçilmezse fark etmez)</legend><div>
        {ROOMS.map((r) => <label key={r} className="check"><input type="checkbox" name="rooms" value={r} defaultChecked={d?.rooms.includes(r)} /><span>{r}</span></label>)}
      </div></fieldset>
      <label>Not<input name="note" maxLength={500} defaultValue={d?.note ?? ""} placeholder="Ör. asansör şart, krediye uygun olsun" /></label>
      <button className={d ? "ghost" : ""}>{d ? "Kaydet" : "Talebi ekle"}</button>
    </form>
  );
}

export default async function MusteriKarti({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, office, owner, admin, me } = await requireOffice();
  const [{ data }, { data: ag }, { data: ds }, { data: ms }, { data: os }, { data: vs }, { data: own }, { data: link }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("agents").select("*").order("name"),
    supabase.from("demands").select("*").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("matches").select("*").eq("customer_id", id).is("offer_id", null).order("over_pct").order("listing_at", { ascending: false }).limit(50),
    supabase.from("offers").select("id,listing_id,status,listings(title,status)").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("viewings").select("*, listings(title)").eq("customer_id", id).order("starts_at", { ascending: false }),
    supabase.from("listing_private").select("listing_id, listings(no,title,status)").eq("owner_id", id),
    supabase.from("customer_links").select("token").eq("customer_id", id).maybeSingle(),
  ]);
  if (!data) notFound();
  const c = data as Customer, D = (ds ?? []) as Demand[], agents = (ag ?? []) as Agent[], mine = admin || c.agent_id === me;
  // Aynı portföy iki talebe birden uyuyorsa bir kez göster
  const M = ((ms ?? []) as Match[]).filter((x, i, a) => a.findIndex((y) => y.listing_id === x.listing_id) === i);
  const O = (os ?? []) as unknown as Offer[], V = (vs ?? []) as V[], P = (own ?? []) as unknown as Own[];
  const here = `/app/musteriler/${id}`, site = await siteUrl(), url = link ? `${site}/t/${link.token}` : "";
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/musteriler">← Müşteriler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{c.name} {P.length > 0 && <span className="tag">mal sahibi</span>}</h1>
        <div className="btns">
          {c.phone && <a className="btn ghost" href={`tel:${c.phone.replace(/[^0-9+]/g, "")}`}>{c.phone}</a>}
          <WaButton phone={c.phone} text={hi(c.name)} label="Yaz" />
        </div>
      </div>
      {!mine && <div className="note">Bu müşteri başka bir danışmana kayıtlı. Bağlantılı gösterim ya da portföyün olduğu için iletişim bilgisini görüyorsun.</div>}
      <div className="grid2">
        {mine && <div className="box">
          <h2>Ne arıyor?</h2>
          {D.map((d) => (
            <details key={d.id + JSON.stringify(d)} className="item">
              <summary>{wants(d)} <Tag map={DEMAND} value={d.status} />{d.note && <span className="muted"> · {d.note}</span>}</summary>
              <DemandForm customer={id} d={d} />
              <div className="btns" style={{ marginTop: 8 }}>
                {(["aktif", "bulundu", "vazgecti"] as const).filter((x) => x !== d.status).map((x) => (
                  <form key={x} action={setDemandStatus}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="customer_id" value={id} /><input type="hidden" name="status" value={x} /><button className="link">{x === "aktif" ? "Yeniden arıyor" : DEMAND[x][0]}</button></form>
                ))}
              </div>
            </details>
          ))}
          <details className="item" key={D.length} open={!D.length && !P.length}><summary className="link">+ Talep ekle</summary><DemandForm customer={id} /></details>
        </div>}
        {mine && <div className="box">
          <h2>Uyan portföyler</h2>
          <ul className="list">
            {M.map((x) => <li key={x.listing_id}><span><Link href={`/app/portfoy/${x.listing_id}`}>{x.title}</Link> <span className="muted">· {place(x)} · {specs(x)} · {priceOf(x)}</span> <Fit m={x} /></span><OfferButton m={x} office={office.name} token={link?.token} site={site} back={here} /></li>)}
            {!M.length && <li className="muted">Gönderilmemiş uygun portföy yok</li>}
          </ul>
          {O.length > 0 && <>
            <h3 style={{ margin: "16px 0 4px" }}>Gönderilenler</h3>
            <ul className="list">{O.map((o) => (
              <li key={o.id}><span><Link href={`/app/portfoy/${o.listing_id}`}>{o.listings?.title}</Link> <Tag map={OFFER} value={o.status} /> {o.listings && o.listings.status !== "aktif" && <Tag map={LISTING} value={o.listings.status} />}</span>
                <span className="btns" style={{ flexWrap: "nowrap" }}>
                  {o.status === "gonderildi" && <form action={setOffer}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="back" value={here} /><input type="hidden" name="status" value="ilgilenmedi" /><button className="danger">İlgilenmedi</button></form>}
                  {o.status !== "ilgilenmedi" && o.listings?.status === "aktif" && <Link className="btn ghost" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={`/app/gosterimler?yeni=1&c=${id}&l=${o.listing_id}`}>Randevu ver</Link>}
                </span></li>
            ))}</ul>
          </>}
        </div>}
        {P.length > 0 && <div className="box">
          <h2>Taşınmazları</h2>
          <ul className="list">{P.map((p) => <li key={p.listing_id}><Link href={`/app/portfoy/${p.listing_id}`}>{p.listings?.no} · {p.listings?.title}</Link><Tag map={LISTING} value={p.listings?.status ?? ""} /></li>)}</ul>
        </div>}
        <div className="box">
          <h2>Gösterimler</h2>
          <ul className="list">
            {V.map((v) => <li key={v.id}><span><Link href={`/app/gosterimler/${v.id}`}>{when(v.starts_at)}</Link> <span className="muted">· {v.listings?.title}{v.feedback ? ` · ${v.feedback}` : ""}</span></span>{v.interest ? <Tag map={INTEREST} value={v.interest} /> : <Tag map={VIEWING} value={v.status} />}</li>)}
            {!V.length && <li className="muted">Henüz gösterim yok</li>}
          </ul>
        </div>
        {mine && <>
          <div className="box">
            <h2>Müşterinin sayfası</h2>
            <p className="muted">Müşteri bu bağlantıdan kendisine gönderilen portföylere &quot;görmek istiyorum&quot; der, randevularını görür. Mal sahibiyse taşınmazını kaç kişinin gezdiğini izler. Şifre istemez; yalnızca kendisine gönder.</p>
            {url && <div className="btns" style={{ alignItems: "center" }}>
              <WaButton phone={c.phone} text={msg.link(office.name, c.name, url)} label="WhatsApp ile gönder" />
              <a className="btn ghost" href={url} target="_blank" rel="noopener noreferrer">Aç</a>
              <form action={renewLink} className="inline"><input type="hidden" name="customer_id" value={id} /><button className="link">Bağlantıyı yenile</button></form>
            </div>}
          </div>
          <div className="box">
            <h2>Bilgiler</h2>
            <form action={saveCustomer} key={JSON.stringify(c)}>
              <input type="hidden" name="id" value={id} />
              <div className="fields">
                <label>Ad soyad<input name="name" defaultValue={c.name} required minLength={2} maxLength={100} /></label>
                <label>Telefon<input name="phone" type="tel" maxLength={30} defaultValue={c.phone ?? ""} /></label>
                <label>E-posta<input name="email" type="email" maxLength={120} defaultValue={c.email ?? ""} /></label>
                {admin && <label>Danışman<AgentSelect agents={agents} value={c.agent_id} /></label>}
              </div>
              <label>Not<input name="note" maxLength={1000} defaultValue={c.note ?? ""} placeholder="Kimlik numarası veya sağlık bilgisi yazma" /></label>
              <label className="check"><input type="checkbox" name="consent" defaultChecked={!!c.consent_at} /><span>Aydınlatıldı, telefon ve WhatsApp iletişim izni var{c.consent_at && ` (${new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" })}${c.source === "online" ? ", online formdan" : ""})`}</span></label>
              <button className="ghost">Kaydet</button>
            </form>
          </div>
        </>}
      </div>
      {admin && <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Müşteri isterse verilerini verebilir (m.11) veya silme talebinde tamamen silebilirsin. İmzalı sözleşme ve gösterme belgelerini yönetmelik gereği en az 5 yıl saklaman gerekir; onları dosyanda tut. Silinen müşterinin satış ve kiralama kaydı adsız olarak kalır. Kalıcı silmeyi yalnızca ofis sahibi yapar; deneme süresi dolmuş olsa da çalışır.</p>
        <div className="btns" style={{ alignItems: "end" }}>
          <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
          {owner && <form action={deleteCustomer} className="btns" style={{ alignItems: "end" }}>
            <input type="hidden" name="id" value={id} />
            <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
            <button className="danger">Müşteriyi kalıcı sil</button>
          </form>}
        </div>
      </div>}
    </>
  );
}
