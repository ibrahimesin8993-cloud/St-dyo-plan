import Link from "next/link";
import { requireOffice, type Agent, type Customer, type Demand } from "@/lib/office";
import { wants } from "@/lib/util";
import { saveCustomer } from "../actions";
import Flash from "../Flash";
import { AgentSelect, WaButton, hi } from "../parts";

const PAGE = 50;
const FILTERS = [["arayan", "Arayanlar"], ["sahip", "Mal sahipleri"], ["sahipsiz", "Danışmanı yok"], ["hepsi", "Hepsi"]];

export default async function Musteriler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; f?: string; sayfa?: string }> }) {
  const sp = await searchParams;
  const { supabase, admin, me } = await requireOffice();
  const filters = FILTERS.filter(([k]) => admin || k !== "sahipsiz");
  const fl = filters.some(([k]) => k === sp.f) ? sp.f! : "hepsi";
  const page = Math.max(1, Math.round(Number(sp.sayfa)) || 1);
  const q = (sp.q ?? "").replace(/[%,()*\\"]/g, "").trim();
  const join = fl === "arayan" && !q ? "!inner" : "";
  let query = supabase.from("customers").select(`*, demands${join}(*), listing_private${fl === "sahip" && !q ? "!inner" : ""}(listing_id)`, { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  const digits = q.replace(/\D/g, "").replace(/^(90|0)/, "");
  if (q) query = query.or(`name.ilike.%${q}%${digits.length >= 3 ? `,phone_key.like.%${digits}%` : ""}`);
  else if (fl === "arayan") query = query.eq("demands.status", "aktif");
  else if (fl === "sahipsiz") query = query.is("agent_id", null);
  const [{ data, count }, { data: ag }] = await Promise.all([query, supabase.from("agents").select("*").order("name")]);
  const list = (data ?? []) as unknown as (Customer & { demands: Demand[]; listing_private: { listing_id: string }[] })[];
  const agents = (ag ?? []) as Agent[], an = new Map(agents.map((a) => [a.id, a.name]));
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const url = (o: Record<string, string>) => "/app/musteriler?" + new URLSearchParams(Object.entries({ f: fl, q, ...o }).filter(([, v]) => v));
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Müşteriler <span className="muted">{count ?? 0}</span></h1>
        <form className="btns" role="search">
          <input name="q" defaultValue={q} placeholder="Ad veya telefon" aria-label="Ara" style={{ width: 230 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <details className="add">
        <summary className="btn">+ Yeni müşteri</summary>
        <div className="box">
          <form action={saveCustomer}>
            <div className="fields">
              <label>Ad soyad<input name="name" required minLength={2} maxLength={100} /></label>
              <label>Telefon<input name="phone" type="tel" maxLength={30} placeholder="05xx xxx xx xx" /></label>
              <label>E-posta<input name="email" type="email" maxLength={120} /></label>
              {admin && <label>Danışman<AgentSelect agents={agents} value={me} /></label>}
              <label>Not<input name="note" maxLength={1000} /></label>
            </div>
            <label className="check"><input type="checkbox" name="consent" /><span>Müşteriye <Link href="/yasal/musteri" target="_blank">aydınlatma metni</Link> verildi; telefon ve WhatsApp ile iletişim izni alındı</span></label>
            <button>Müşteriyi ekle</button>
          </form>
        </div>
      </details>
      <div className="chips">{filters.map(([k, v]) => <Link key={k} href={url({ f: k, q: "" })} className={!q && k === fl ? "on" : ""}>{v}</Link>)}</div>
      <div className="box scroll">
        <table>
          <thead><tr><th>Müşteri</th><th>Ne arıyor</th><th>Danışman</th><th></th></tr></thead>
          <tbody>
            {list.map((c) => {
              const d = c.demands.filter((x) => x.status === "aktif");
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/musteriler/${c.id}`}><b>{c.name}</b></Link> {c.listing_private.length > 0 && <span className="tag">mal sahibi</span>} {c.source === "online" && <span className="tag w">internetten</span>}</td>
                  <td>{d.map((x) => <div key={x.id}>{wants(x)}</div>)}{!d.length && <span className="muted">–</span>}</td>
                  <td>{an.get(c.agent_id ?? "") ?? <span className="muted">Atanmadı</span>}</td>
                  <td><WaButton phone={c.phone} text={hi(c.name)} label="Yaz" /></td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={4} className="muted">Kayıt yok.</td></tr>}
          </tbody>
        </table>
        {pages > 1 && (
          <div className="btns" style={{ marginTop: 12, alignItems: "center" }}>
            {page > 1 && <Link className="btn ghost" href={url({ sayfa: String(page - 1) })}>← Önceki</Link>}
            <span className="muted">{page} / {pages}</span>
            {page < pages && <Link className="btn ghost" href={url({ sayfa: String(page + 1) })}>Sonraki →</Link>}
          </div>
        )}
      </div>
    </>
  );
}
