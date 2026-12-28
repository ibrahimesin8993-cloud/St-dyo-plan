import Link from "next/link";
import { QUOTE, requireFirm, siteUrl, type QTotals, type Quote } from "@/lib/firm";
import { fdate, localDate, qstatus, tl, today } from "@/lib/util";
import Flash from "../Flash";
import { QuoteTag, WaButton, customerName, place, quoteAsk } from "../parts";

const FILTERS: [string, string][] = [["", "Hepsi"], ["bekleyen", "Cevap bekleyen"], ["is", "İş günü verilecek"], ["taslak", "Taslak"], ["kapanan", "Reddedilen, süresi dolan"]];

export default async function Teklifler({ searchParams }: { searchParams: Promise<{ m?: string; f?: string }> }) {
  const { m, f } = await searchParams;
  const { supabase, firm } = await requireFirm();
  const [{ data: qs }, { data: ts }, site] = await Promise.all([supabase.from("quotes").select(QUOTE).order("no", { ascending: false }), supabase.from("quote_totals").select("*"), siteUrl()]);
  const all = (qs ?? []) as Quote[], tot = new Map(((ts ?? []) as QTotals[]).map((x) => [x.quote_id, x])), sum = (list: Quote[]) => list.reduce((a, q) => a + Number(tot.get(q.id)?.total ?? 0), 0);
  const group = (q: Quote, k = f) => { const st = qstatus(q); return k === "bekleyen" ? st === "gonderildi" : k === "is" ? st === "onaylandi" && !tot.get(q.id)?.job_id : k === "taslak" ? st === "taslak" : k === "kapanan" ? st === "suresi" || st === "reddedildi" : true; };
  const list = all.filter((q) => group(q)), year = today().slice(0, 4), mine = all.filter((q) => q.sent_at && localDate(q.sent_at).startsWith(year)), won = mine.filter((q) => q.status === "onaylandi"), open = all.filter((q) => group(q, "bekleyen")), ready = all.filter((q) => group(q, "is"));
  return (
    <>
      <Flash m={m} />
      <div className="row"><h1>Teklifler</h1><Link className="btn" href="/app/teklifler/yeni">+ Teklif hazırla</Link></div>
      <div className="kpis">
        <div className="kpi"><span>Cevap bekleyen</span><b>{tl(sum(open))}</b><span>{open.length} teklif</span></div>
        <div className="kpi"><span>Onaylandı, iş günü verilecek</span><b>{tl(sum(ready))}</b><span>{ready.length} teklif</span></div>
        <div className="kpi"><span>{year} onay oranı</span><b>{mine.length ? `%${Math.round((won.length / mine.length) * 100)}` : "–"}</b><span>{mine.length} tekliften {won.length} onay</span></div>
      </div>
      <div className="chips">{FILTERS.map(([k, l]) => <Link key={k} className={(f ?? "") === k ? "on" : ""} href={k ? `/app/teklifler?f=${k}` : "/app/teklifler"}>{l}</Link>)}</div>
      <div className="box scroll">
        <table>
          <thead><tr><th>No</th><th>Müşteri</th><th>Konu</th><th>Tutar</th><th>Durum</th><th>Geçerlilik</th><th></th></tr></thead>
          <tbody>
            {list.map((q) => {
              const st = qstatus(q), t = tot.get(q.id);
              return (
                <tr key={q.id}>
                  <td>{q.no}</td><td><Link href={`/app/musteriler/${q.customer_id}`}>{customerName(q)}</Link> <span className="muted">{place(q.addresses)}</span></td>
                  <td><Link href={`/app/teklifler/${q.id}`}>{q.title}</Link></td><td><b>{tl(t?.total)}</b></td>
                  <td><QuoteTag status={st} /> {t?.job_id && <Link href={`/app/is/${t.job_id}`}>işe çevrildi</Link>}</td><td>{fdate(q.valid_until)}</td>
                  <td>{st === "gonderildi" ? <WaButton phone={q.customers?.phone} text={quoteAsk(firm.name, q, site)} label="Sor" /> : group(q, "is") && <Link className="btn small" href={`/app/teklifler/${q.id}`}>Gün ver</Link>}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={7} className="muted">{f ? "Bu durumda teklif yok." : "Henüz teklif yok. Kalemleri yaz, bağlantıyı WhatsApp'tan gönder; müşteri telefonundan onaylasın."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
