import Link from "next/link";
import { requireOffice, type Demand, type Match } from "@/lib/office";
import { KIND, OFFER, place, priceOf, specs, wants } from "@/lib/util";
import Flash from "../Flash";
import { Fit, OfferButton, Tag, siteUrl } from "../parts";

const MAX = 400;

export default async function Eslesmeler({ searchParams }: { searchParams: Promise<{ m?: string; tur?: string; hepsi?: string }> }) {
  const sp = await searchParams;
  const { supabase, office } = await requireOffice();
  const tur = sp.tur && Object.hasOwn(KIND, sp.tur) ? sp.tur : "", all = sp.hepsi === "1";
  let q = supabase.from("matches").select("*").order("demand_at", { ascending: false }).order("over_pct").order("listing_at", { ascending: false }).limit(MAX);
  if (tur) q = q.eq("kind", tur);
  if (!all) q = q.is("offer_id", null);
  const { data } = await q;
  const M = (data ?? []) as Match[], ids = [...new Set(M.map((x) => x.demand_id))], cids = [...new Set(M.map((x) => x.customer_id))];
  const [{ data: ds }, { data: links }] = ids.length ? await Promise.all([
    supabase.from("demands").select("*").in("id", ids), supabase.from("customer_links").select("customer_id,token").in("customer_id", cids),
  ]) : [{ data: [] }, { data: [] }];
  const D = new Map(((ds ?? []) as Demand[]).map((d) => [d.id, d])), tok = new Map((links ?? []).map((l) => [l.customer_id, l.token as string]));
  const site = await siteUrl();
  const url = (o: Record<string, string>) => "/app/eslesmeler?" + new URLSearchParams(Object.entries({ tur, hepsi: all ? "1" : "", ...o }).filter(([, v]) => v));
  return (
    <>
      <Flash m={sp.m} />
      <h1 style={{ fontSize: 26, marginBottom: 6 }}>Eşleşmeler</h1>
      <p className="muted">Her talebin altında ona uyan aktif portföyler. Bütçeyi en çok %10 aşan ya da istenenden en çok %10 küçük olanlar &quot;yakın&quot; diye gösterilir.</p>
      <div className="chips">
        {[["", "Tümü"], ...Object.entries(KIND)].map(([k, v]) => <Link key={k} href={url({ tur: k })} className={k === tur ? "on" : ""}>{v}</Link>)}
        <Link href={url({ hepsi: all ? "" : "1" })} className={all ? "on" : ""}>Gönderilenleri de göster</Link>
      </div>
      {ids.map((id) => {
        const rows = M.filter((x) => x.demand_id === id), d = D.get(id);
        return (
          <div className="box" key={id}>
            <h2 style={{ marginBottom: 2 }}><Link href={`/app/musteriler/${rows[0].customer_id}`}>{rows[0].customer_name}</Link></h2>
            <p className="muted" style={{ margin: 0 }}>{d && wants(d)}{d?.note && ` · ${d.note}`}</p>
            <ul className="list">{rows.map((x) => (
              <li key={x.listing_id}><span><Link href={`/app/portfoy/${x.listing_id}`}>{x.title}</Link> <span className="muted">· {place(x)} · {specs(x)} · {priceOf(x)}</span> <Fit m={x} /></span>
                {x.offer_status ? <Tag map={OFFER} value={x.offer_status} /> : <OfferButton m={x} office={office.name} token={tok.get(x.customer_id)} site={site} back={url({})} />}</li>
            ))}</ul>
          </div>
        );
      })}
      {!M.length && <div className="note">Gönderilmeyi bekleyen eşleşme yok. <Link href="/app/portfoy">Portföy</Link> ya da <Link href="/app/musteriler">müşteri talebi</Link> ekle.</div>}
      {M.length === MAX && <p className="muted">İlk {MAX} eşleşme gösteriliyor.</p>}
    </>
  );
}
