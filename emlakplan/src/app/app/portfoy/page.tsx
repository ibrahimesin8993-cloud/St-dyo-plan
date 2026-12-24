import Link from "next/link";
import { requireOffice, type Agent, type Listing } from "@/lib/office";
import { KIND, LISTING, authLeft, place, priceOf, specs, tl } from "@/lib/util";
import Flash from "../Flash";
import { CustomerSelect, Tag } from "../parts";
import ListingForm from "./ListingForm";

const PAGE = 48;

export default async function Portfoy({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; durum?: string; tur?: string; ben?: string; sayfa?: string }> }) {
  const sp = await searchParams;
  const { supabase, office, admin, me } = await requireOffice();
  const durum = sp.durum && (Object.hasOwn(LISTING, sp.durum) || sp.durum === "hepsi") ? sp.durum : "aktif";
  const tur = sp.tur && Object.hasOwn(KIND, sp.tur) ? sp.tur : "";
  const ben = sp.ben === "1" ? "1" : "";
  const page = Math.max(1, Math.round(Number(sp.sayfa)) || 1);
  const q = (sp.q ?? "").replace(/[%,()*\\"]/g, "").trim();
  let query = supabase.from("listings").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (q) query = query.or(`title.ilike.%${q}%,district.ilike.%${q}%,neighborhood.ilike.%${q}%${/^\d{1,8}$/.test(q) ? `,no.eq.${q}` : ""}`);
  else if (durum !== "hepsi") query = query.eq("status", durum);
  if (tur) query = query.eq("kind", tur);
  if (ben && me) query = query.eq("agent_id", me);
  const [{ data, count }, { data: ag }, { data: cs }] = await Promise.all([
    query, supabase.from("agents").select("*").order("name"), supabase.from("customers").select("id,name,phone").order("name").limit(1000),
  ]);
  const list = (data ?? []) as Listing[], agents = (ag ?? []) as Agent[], an = new Map(agents.map((a) => [a.id, a.name]));
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const url = (o: Record<string, string>) => "/app/portfoy?" + new URLSearchParams(Object.entries({ durum, tur, ben, q, ...o }).filter(([, v]) => v));
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Portföy <span className="muted">{count ?? 0}</span></h1>
        <form className="btns" role="search">
          <input name="q" defaultValue={q} placeholder="Başlık, bölge veya no" aria-label="Ara" style={{ width: 230 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <details className="add">
        <summary className="btn">+ Yeni portföy</summary>
        <div className="box">
          <ListingForm agents={agents} admin={admin} me={me} city={office.city?.split("/")[0].trim()}>
            <label>Mal sahibi<CustomerSelect list={cs ?? []} name="owner_id" /></label>
            <label>Açık adres (herkese gösterilmez)<input name="address" maxLength={300} autoComplete="off" /></label>
          </ListingForm>
          <p className="muted">Mal sahibi listede yoksa önce <Link href="/app/musteriler">Müşteriler</Link>&apos;e ekle ya da sonra portföy kartından seç.</p>
        </div>
      </details>
      <div className="chips">
        {[...Object.entries(LISTING).map(([k, [v]]) => [k, v]), ["hepsi", "Hepsi"]].map(([k, v]) => <Link key={k} href={url({ durum: k, q: "" })} className={!q && k === durum ? "on" : ""}>{v}</Link>)}
        <span className="muted" style={{ alignSelf: "center" }}>Tür:</span>
        {[["", "Tümü"], ...Object.entries(KIND)].map(([k, v]) => <Link key={k} href={url({ tur: k })} className={k === tur ? "on" : ""}>{v}</Link>)}
        {me && <Link href={url({ ben: ben ? "" : "1" })} className={ben ? "on" : ""}>Benim portföyüm</Link>}
      </div>
      <div className="cards">
        {list.map((l) => {
          const left = authLeft(l.auth_end);
          return (
            <Link key={l.id} href={`/app/portfoy/${l.id}`} className="prop">
              <span className="muted">{l.no} · {KIND[l.kind]}{l.status !== "aktif" && <> <Tag map={LISTING} value={l.status} /></>}</span>
              <span className="t">{l.title}</span>
              <span className="muted">{place(l)}</span>
              <span className="muted">{specs(l)}</span>
              <span className="pr">{priceOf(l)} {l.prev_price && Number(l.prev_price) > Number(l.price) && <s>{tl(l.prev_price)}</s>}</span>
              <span className="muted">{an.get(l.agent_id ?? "") ?? "Danışman yok"} {l.status === "aktif" && (left === null ? <span className="tag w">yetki tarihi yok</span> : left < 0 ? <span className="tag r">yetki doldu</span> : left <= 15 ? <span className="tag w">yetki {left} gün</span> : null)}</span>
            </Link>
          );
        })}
      </div>
      {!list.length && <p className="muted">Kayıt yok.</p>}
      {pages > 1 && (
        <div className="btns" style={{ alignItems: "center" }}>
          {page > 1 && <Link className="btn ghost" href={url({ sayfa: String(page - 1) })}>← Önceki</Link>}
          <span className="muted">{page} / {pages}</span>
          {page < pages && <Link className="btn ghost" href={url({ sayfa: String(page + 1) })}>Sonraki →</Link>}
        </div>
      )}
    </>
  );
}
