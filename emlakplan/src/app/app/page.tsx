import Link from "next/link";
import { requireOffice, type Deal, type Match, type Viewing } from "@/lib/office";
import { addDays, authLeft, fdate, localDate, localTime, place, priceOf, tl, toISO, today, wants, when } from "@/lib/util";
import Flash from "./Flash";
import { Fit, OfferButton, WaButton, hi, msg, siteUrl } from "./parts";

type V = Viewing & { listings: { title: string } | null; customers: { name: string; phone: string | null } | null; agents: { name: string } | null };
type L = { id: string; no: number; title: string; auth_end: string; listing_private: { customers: { name: string; phone: string | null } | null }[] };
type D = { id: string; customer_id: string; kind: string; type: string | null; areas: string[]; rooms: string[]; min_price: number | null; max_price: number | null; min_m2: number | null; created_at: string; customers: { name: string; phone: string | null } | null };
type O = { id: string; customer_id: string; listing_id: string; customers: { name: string; phone: string | null } | null; listings: { title: string } | null };

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, office, admin, me } = await requireOffice();
  const t = today(), month = t.slice(0, 8) + "01", now = new Date().toISOString();
  const vq = "*, listings(title), customers(name,phone), agents(name)";
  let auth = supabase.from("listings").select("id,no,title,auth_end,listing_private(customers(name,phone))").in("status", ["aktif", "kapora"]).lte("auth_end", addDays(t, 15)).order("auth_end");
  if (!admin) auth = auth.eq("agent_id", me ?? "");
  // Danışmanın iş listesine yalnızca kendi gösterimleri düşer
  const own = (st: string) => { const q = supabase.from("viewings").select(vq).eq("status", st); return admin ? q : q.eq("agent_id", me ?? ""); };
  const [active, demands, { data: vs }, { data: reqs }, { data: late }, { data: ds }, { data: wantsSee }, { data: ms }, { data: auths }, { data: deals }] = await Promise.all([
    supabase.from("listings").select("id", { count: "exact", head: true }).eq("status", "aktif"),
    supabase.from("demands").select("id", { count: "exact", head: true }).eq("status", "aktif"),
    own("planli").gte("starts_at", toISO(t, "00:00")).lt("starts_at", toISO(addDays(t, 2), "00:00")).order("starts_at"),
    own("talep").order("created_at", { ascending: false }).limit(12),
    own("planli").lt("ends_at", now).order("starts_at", { ascending: false }).limit(8),
    supabase.from("demands").select("*, customers(name,phone)").eq("status", "aktif").eq("source", "online").gte("created_at", addDays(t, -7)).order("created_at", { ascending: false }).limit(8),
    supabase.from("offers").select("id,customer_id,listing_id,customers(name,phone),listings!inner(title,status)").eq("status", "istiyor").eq("listings.status", "aktif").order("answered_at", { ascending: false }).limit(20),
    supabase.from("matches").select("*").is("offer_id", null).order("listing_at", { ascending: false }).order("over_pct").limit(8),
    auth,
    admin ? supabase.from("deal_summary").select("*") : Promise.resolve({ data: [] }),
  ]);
  const M = (ms ?? []) as Match[], DL = (deals ?? []) as Deal[];
  // Görmek isteyen müşterinin o portföy için gösterimi zaten varsa listeden düşer
  const W = (wantsSee ?? []) as unknown as O[];
  const { data: booked } = W.length ? await supabase.from("viewings").select("customer_id,listing_id").in("customer_id", W.map((w) => w.customer_id)).in("status", ["talep", "planli", "yapildi"]) : { data: [] };
  const see = W.filter((w) => !(booked ?? []).some((b) => b.customer_id === w.customer_id && b.listing_id === w.listing_id));
  const { data: links } = M.length ? await supabase.from("customer_links").select("customer_id,token").in("customer_id", M.map((x) => x.customer_id)) : { data: [] };
  const tok = new Map((links ?? []).map((l) => [l.customer_id, l.token as string]));
  const site = await siteUrl();
  const todays = ((vs ?? []) as V[]).filter((v) => localDate(v.starts_at) === t);
  const due = DL.reduce((a, d) => a + Math.max(0, d.owner_due - d.owner_paid) + Math.max(0, d.buyer_due - d.buyer_paid), 0);
  return (
    <>
      <Flash m={m} />
      {admin && !office.license_no && <div className="note warn">İlanlarda yetki belgesi numarası yazmak zorunlu. <Link href="/app/ayarlar">Ayarlar</Link>&apos;dan ekle; online portföy sayfanda ve gösterme belgesinde görünsün.</div>}
      <div className="kpis">
        <div className="kpi"><span>Aktif portföy</span><b>{active.count ?? 0}</b></div>
        <div className="kpi"><span>Arayan müşteri talebi</span><b>{demands.count ?? 0}</b></div>
        <div className="kpi"><span>Bugünkü gösterim</span><b>{todays.length}</b></div>
        {admin && <>
          <div className="kpi"><span>Bu ay hizmet bedeli (KDV hariç)</span><b>{tl(DL.filter((d) => d.date >= month).reduce((a, d) => a + Number(d.fee), 0))}</b></div>
          <div className="kpi"><span>Bekleyen alacak (KDV dahil)</span><b>{tl(due)}</b></div>
        </>}
      </div>
      <div className="grid2">
        {(reqs?.length ?? 0) > 0 && <div className="box">
          <h2>Onay bekleyen gösterim istekleri</h2>
          <ul className="list">{((reqs ?? []) as V[]).map((v) => <li key={v.id}><span><Link href={`/app/gosterimler/${v.id}`}>{v.customers?.name ?? "Müşteri"}</Link> <span className="muted">· {v.listings?.title} · {when(v.starts_at)}</span></span><Link className="btn" href={`/app/gosterimler/${v.id}`}>Aç</Link></li>)}</ul>
        </div>}
        {see.length > 0 && <div className="box">
          <h2>Görmek istiyor</h2>
          <ul className="list">{see.map((o) => <li key={o.id}><span><Link href={`/app/musteriler/${o.customer_id}`}>{o.customers?.name}</Link> <span className="muted">· {o.listings?.title}</span></span><Link className="btn" href={`/app/gosterimler?yeni=1&c=${o.customer_id}&l=${o.listing_id}`}>Randevu ver</Link></li>)}</ul>
        </div>}
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}><h2 style={{ margin: 0 }}>Bugün ve yarın</h2><Link className="btn ghost" href="/app/gosterimler?yeni=1">Gösterim ekle</Link></div>
          <ul className="list">
            {((vs ?? []) as V[]).map((v) => (
              <li key={v.id}><span><Link href={`/app/gosterimler/${v.id}`}>{localDate(v.starts_at) === t ? "Bugün" : "Yarın"} {localTime(v.starts_at)}</Link> <span className="muted">· {v.customers?.name ?? "Başka danışmanın müşterisi"} · {v.listings?.title}{v.agents ? ` · ${v.agents.name}` : ""}</span></span>
                {v.customers && <WaButton phone={v.customers.phone} text={msg.planned(office.name, v.customers.name, v.listings?.title ?? "", v.starts_at, v.agents?.name)} label="Hatırlat" />}</li>
            ))}
            {!vs?.length && <li className="muted">Planlı gösterim yok</li>}
          </ul>
          {(late?.length ?? 0) > 0 && <>
            <h3 style={{ margin: "16px 0 4px" }}>Sonucu yazılmamış</h3>
            <ul className="list">{((late ?? []) as V[]).map((v) => <li key={v.id}><span><Link href={`/app/gosterimler/${v.id}`}>{v.customers?.name}</Link> <span className="muted">· {v.listings?.title} · {fdate(localDate(v.starts_at))}</span></span></li>)}</ul>
          </>}
        </div>
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}><h2 style={{ margin: 0 }}>Gönderilmeyi bekleyen eşleşmeler</h2><Link href="/app/eslesmeler">Tümü</Link></div>
          <ul className="list">
            {M.map((x) => (
              <li key={x.demand_id + x.listing_id}><span><Link href={`/app/musteriler/${x.customer_id}`}>{x.customer_name}</Link> <span className="muted">· <Link href={`/app/portfoy/${x.listing_id}`}>{x.title}</Link> · {place(x)} · {priceOf(x)}</span> <Fit m={x} /></span>
                <OfferButton m={x} office={office.name} token={tok.get(x.customer_id)} site={site} back="/app" /></li>
            ))}
            {!M.length && <li className="muted">Yeni eşleşme yok. Portföy ve talep ekledikçe burada çıkar.</li>}
          </ul>
        </div>
        {(ds?.length ?? 0) > 0 && <div className="box">
          <h2>İnternetten gelen talepler (son 7 gün)</h2>
          <ul className="list">{((ds ?? []) as D[]).map((d) => <li key={d.id}><span><Link href={`/app/musteriler/${d.customer_id}`}>{d.customers?.name}</Link> <span className="muted">· {wants(d)}</span></span><WaButton phone={d.customers?.phone} text={`${hi(d.customers?.name)}${office.name} olarak talebiniz için yazıyoruz. `} label="Yaz" /></li>)}</ul>
        </div>}
        {(auths?.length ?? 0) > 0 && <div className="box">
          <h2>Yetkisi biten portföyler</h2>
          <p className="muted">Yetki bitince ilan verilemez; satış, kiralama ya da sürenin dolmasından sonra dış sitelerdeki ilan 3 gün içinde kaldırılmalı.</p>
          <ul className="list">{((auths ?? []) as unknown as L[]).map((l) => {
            const left = authLeft(l.auth_end)!, o = l.listing_private[0]?.customers;
            return <li key={l.id}><span><Link href={`/app/portfoy/${l.id}`}>{l.no} · {l.title}</Link> <span className={`tag ${left < 0 ? "r" : "w"}`}>{left < 0 ? `${-left} gün önce doldu` : left === 0 ? "bugün doluyor" : `${left} gün kaldı`}</span></span><WaButton phone={o?.phone} text={msg.authEnds(office.name, o?.name ?? null, l.title, left)} label="Yenilemesini iste" /></li>;
          })}</ul>
        </div>}
      </div>
    </>
  );
}
