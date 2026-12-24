import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOffice, type Agent, type Customer, type Listing, type Match, type Viewing } from "@/lib/office";
import { INTEREST, KIND, LISTING, OFFER, VIEWING, authLeft, fdate, localDate, place, priceOf, specs, tl, today, when } from "@/lib/util";
import { addDeal, deleteListing, savePrivate, setListingStatus } from "../../actions";
import Flash from "../../Flash";
import { AgentSelect, CustomerSelect, Fit, OfferButton, Tag, WaButton, hi, siteUrl } from "../../parts";
import ListingForm from "../ListingForm";

type V = Viewing & { customers: { name: string } | null };

export default async function PortfoyKarti({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, office, owner, admin, me } = await requireOffice();
  const [{ data }, { data: priv }, { data: ag }, { data: ms }, { data: vs }, { data: cs }, { data: offers }] = await Promise.all([
    supabase.from("listings").select("*").eq("id", id).maybeSingle(),
    supabase.from("listing_private").select("*").eq("listing_id", id).maybeSingle(),
    supabase.from("agents").select("*").order("name"),
    supabase.from("matches").select("*").eq("listing_id", id).order("over_pct").order("demand_at", { ascending: false }).limit(60),
    supabase.from("viewings").select("*, customers(name)").eq("listing_id", id).order("starts_at", { ascending: false }).limit(60),
    supabase.from("customers").select("*").order("name").limit(1000),
    supabase.from("offers").select("id,status").eq("listing_id", id),
  ]);
  if (!data) notFound();
  const l = data as Listing, M = (ms ?? []) as Match[], V = (vs ?? []) as V[], agents = (ag ?? []) as Agent[], C = (cs ?? []) as Customer[];
  const mine = !!priv; // yönetim ya da bu portföyün danışmanı
  const own = C.find((c) => c.id === priv?.owner_id);
  const left = authLeft(l.auth_end), here = `/app/portfoy/${id}`, site = await siteUrl();
  const { data: links } = M.length ? await supabase.from("customer_links").select("customer_id,token").in("customer_id", M.map((x) => x.customer_id)) : { data: [] };
  const tok = new Map((links ?? []).map((x) => [x.customer_id, x.token as string]));
  const isLive = l.online && l.status === "aktif" && left !== null && left >= 0 && office.booking_enabled;
  const done = V.filter((v) => v.status === "yapildi");
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/portfoy">← Portföy</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{l.title} <Tag map={LISTING} value={l.status} /></h1>
        <div className="btns">
          {l.status !== "kapandi" && l.status !== "pasif" && <Link className="btn" href={`/app/gosterimler?yeni=1&l=${id}`}>Gösterim ekle</Link>}
          {isLive && <a className="btn ghost" href={`/p/${office.slug}/${l.no}`} target="_blank" rel="noopener noreferrer">Online sayfada aç</a>}
        </div>
      </div>
      <p className="muted" style={{ marginTop: 0 }}>Portföy {l.no} · {KIND[l.kind]} · {specs(l)} · {place(l)}, {l.city} · {agents.find((a) => a.id === l.agent_id)?.name ?? "Danışman atanmadı"}</p>
      {l.status === "aktif" && (left === null || left < 0) && <div className="note warn">{left === null ? "Yetki bitiş tarihi girilmedi" : `Yetki ${fdate(l.auth_end)} tarihinde doldu`}: bu portföy online sayfanda görünmez. Mal sahibinin e-Devlet&apos;ten verdiği ilan yetkisi ve sözleşmenin bitiş tarihini aşağıdan gir.</div>}
      <div className="kpis">
        <div className="kpi"><span>{l.kind === "kiralik" ? "Aylık kira" : "Fiyat"}</span><b>{tl(l.price)}</b>{l.prev_price && <span>önceki {tl(l.prev_price)} · {fdate(localDate(l.price_changed_at!))}</span>}</div>
        <div className="kpi"><span>Gönderildi / görmek istiyor</span><b>{offers?.length ?? 0} / {(offers ?? []).filter((o) => o.status === "istiyor").length}</b></div>
        <div className="kpi"><span>Yapılan gösterim</span><b>{done.length}</b><span>{done.filter((v) => v.interest === "begendi").length} beğendi, {done.filter((v) => v.interest === "dusunuyor").length} düşünüyor</span></div>
        <div className="kpi"><span>Yetki</span><b>{left === null ? "–" : left < 0 ? "Doldu" : `${left} gün`}</b>{l.auth_end && <span>{fdate(l.auth_end)} {l.auth_end.slice(0, 4)}</span>}</div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Bu portföyü arayanlar</h2>
          <ul className="list">
            {M.map((x) => (
              <li key={x.demand_id}><span><Link href={`/app/musteriler/${x.customer_id}`}>{x.customer_name}</Link> <Fit m={x} /></span>
                {x.offer_status ? <Tag map={OFFER} value={x.offer_status} /> : <OfferButton m={x} office={office.name} token={tok.get(x.customer_id)} site={site} back={here} />}</li>
            ))}
            {!M.length && <li className="muted">{l.status === "aktif" ? "Uyan talep yok. Yeni talep girilince burada çıkar." : "Portföy aktif olmadığı için eşleştirilmiyor."}</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Gösterimler</h2>
          <ul className="list" style={{ maxHeight: 340, overflowY: "auto" }}>
            {V.map((v) => <li key={v.id}><span><Link href={`/app/gosterimler/${v.id}`}>{when(v.starts_at)}</Link> <span className="muted">· {v.customers?.name ?? "Başka danışmanın müşterisi"}{v.feedback ? ` · ${v.feedback}` : ""}</span></span>{v.interest ? <Tag map={INTEREST} value={v.interest} /> : <Tag map={VIEWING} value={v.status} />}</li>)}
            {!V.length && <li className="muted">Henüz gösterim yok</li>}
          </ul>
        </div>
        {mine && <div className="box">
          <h2>Mal sahibi ve özel bilgiler</h2>
          <p className="muted">Yalnızca yönetim ve portföyün danışmanı görür; online sayfada yer almaz.</p>
          <form action={savePrivate} key={JSON.stringify(priv)}>
            <input type="hidden" name="listing_id" value={id} />
            <label>Mal sahibi<CustomerSelect list={C} name="owner_id" value={priv.owner_id} /></label>
            <label>Açık adres<input name="address" maxLength={300} defaultValue={priv.address ?? ""} autoComplete="off" /></label>
            <label>İneceği en düşük fiyat (₺)<input name="min_price" type="number" min={0} step="0.01" defaultValue={priv.min_price ?? ""} /></label>
            <label>Not (anahtar, kapıcı vb.)<input name="note" maxLength={1000} defaultValue={priv.note ?? ""} /></label>
            <button className="ghost">Kaydet</button>
          </form>
          {own && <div className="btns" style={{ marginTop: 12, alignItems: "center" }}><Link href={`/app/musteriler/${own.id}`}>{own.name}</Link><WaButton phone={own.phone} text={hi(own.name)} label="Mal sahibine yaz" /></div>}
        </div>}
        {admin && (l.status === "aktif" || l.status === "kapora") && <div className="box">
          <h2>{l.kind === "satilik" ? "Satıldı" : "Kiralandı"}</h2>
          <form action={addDeal}>
            <input type="hidden" name="listing_id" value={id} />
            <div className="fields">
              <label>{l.kind === "satilik" ? "Alıcı" : "Kiracı"}<CustomerSelect list={C.filter((c) => c.id !== priv?.owner_id)} /></label>
              <label>{l.kind === "satilik" ? "Satış bedeli (₺)" : "Aylık kira (₺)"}<input name="price" type="number" min={1} step="0.01" required defaultValue={Number(l.price)} /></label>
              <label>Tarih<input name="date" type="date" defaultValue={today()} max={today()} /></label>
              <label>Danışman<AgentSelect agents={agents} value={l.agent_id} /></label>
              <label>Mal sahibinden bedel (₺)<input name="fee_owner" type="number" min={0} step="0.01" placeholder="Boşsa hesaplanır" /></label>
              <label>{l.kind === "satilik" ? "Alıcıdan" : "Kiracıdan"} bedel (₺)<input name="fee_buyer" type="number" min={0} step="0.01" placeholder="Boşsa hesaplanır" /></label>
              <label>Danışman payı (%)<input name="agent_rate" type="number" min={0} max={100} step="0.01" placeholder="Boşsa danışmanın oranı" /></label>
            </div>
            <p className="muted">Bedeller KDV hariçtir. Boş bırakırsan toplam {l.kind === "satilik" ? `%${Number(office.sale_fee_pct).toLocaleString("tr-TR")}` : `${Number(office.rent_fee_months).toLocaleString("tr-TR")} aylık kira`} iki tarafa eşit bölünür. Yasal üst sınır: {l.kind === "satilik" ? "satış bedelinin toplam %4'ü" : "toplam bir aylık kira"}.</p>
            <button>{l.kind === "satilik" ? "Satışı kaydet" : "Kiralamayı kaydet"}</button>
          </form>
        </div>}
      </div>
      {mine && <div className="box">
        <h2>Portföy bilgileri</h2>
        <ListingForm key={JSON.stringify(l)} l={l} agents={agents} admin={admin} me={me} />
        {l.status !== "kapandi" && <div className="btns" style={{ marginTop: 10 }}>
          {(["aktif", "kapora", "pasif"] as const).filter((x) => x !== l.status).map((x) => (
            <form key={x} action={setListingStatus} className="inline"><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={x} /><button className={x === "pasif" ? "danger" : "link"}>{x === "aktif" ? "Aktif yap" : x === "kapora" ? "Kapora alındı" : "Pasife al"}</button></form>
          ))}
        </div>}
      </div>}
      {!mine && l.description && <div className="box"><h2>Açıklama</h2><p className="pre">{l.description}</p></div>}
      {!mine && <p className="muted">Bu portföy başka bir danışmanda. Müşterin ilgileniyorsa gösterim eklemeden önce danışmanıyla konuş. Fiyat: {priceOf(l)}</p>}
      {owner && l.status !== "kapandi" && <details className="box"><summary className="danger" style={{ cursor: "pointer" }}>Portföyü kalıcı sil</summary>
        <form action={deleteListing} className="btns" style={{ alignItems: "end", marginTop: 10 }}>
          <input type="hidden" name="id" value={id} />
          <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
          <button className="danger">Kalıcı sil</button>
        </form>
      </details>}
    </>
  );
}
