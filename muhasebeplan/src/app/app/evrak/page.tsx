import Link from "next/link";
import { DOC_Q, requireOffice, siteUrl, type DocItem } from "@/lib/office";
import { addMonth, fdate, isMonth, localDate, periodName, today, waLink } from "@/lib/util";
import { saveDocs } from "../actions";
import Flash from "../Flash";
import { WaButton, docText } from "../parts";

export default async function Evrak({ searchParams }: { searchParams: Promise<{ ay?: string; f?: string; m?: string }> }) {
  const sp = await searchParams, now = addMonth(today().slice(0, 7), -1), ay = isMonth(sp.ay) ? sp.ay : now;
  const { supabase, office } = await requireOffice();
  await supabase.rpc("fill_office", { p_office: office.id });
  const [{ data }, site] = await Promise.all([supabase.from("doc_items").select(DOC_Q).eq("period", ay + "-01").order("name").limit(5000), siteUrl()]);
  const by = new Map<string, DocItem[]>(); for (const d of (data ?? []) as DocItem[]) by.set(d.client_id, [...(by.get(d.client_id) ?? []), d]);
  const left = (xs: DocItem[]) => xs.filter((x) => !x.got_at), rows = [...by].sort((a, b) => left(b[1]).length - left(a[1]).length || (a[1][0].clients?.name ?? "").localeCompare(b[1][0].clients?.name ?? "", "tr"));
  const list = rows.filter(([, xs]) => (sp.f === "eksik" ? left(xs).length > 0 : sp.f === "gonderdi" ? xs.some((x) => x.sent_at && !x.got_at) : true)), full = rows.filter(([, xs]) => !left(xs).length).length, q = (a: string, f = sp.f ?? "") => `/app/evrak?ay=${a}${f ? `&f=${f}` : ""}`, here = q(ay);
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1>{periodName(ay + "-01")} evrakı <span className="muted">{full} / {rows.length} müvekkil tamam</span></h1>
        <div className="btns"><Link className="btn ghost" href={q(addMonth(ay, -1))} aria-label="Önceki ay">←</Link><Link className="btn ghost" href="/app/evrak">Son dönem</Link><Link className="btn ghost" href={q(addMonth(ay, 1))} aria-label="Sonraki ay">→</Link></div>
      </div>
      <div className="chips">{[["", "Hepsi"], ["eksik", "Eksiği olanlar"], ["gonderdi", "Gönderdim diyenler"]].map(([k, l]) => <Link key={k} className={(sp.f ?? "") === k ? "on" : ""} href={q(ay, k)}>{l}</Link>)}</div>
      <div className="cols">
        {list.map(([id, xs]) => {
          const miss = left(xs), ask = miss.filter((x) => !x.sent_at);
          return (
            <div className="box" key={id}>
              <h2><Link href={`/app/muvekkiller/${id}`}>{xs[0].clients?.name}</Link> {miss.length ? <span className="tag w">{miss.length} eksik</span> : <span className="tag g">tamam</span>}</h2>
              <form action={saveDocs} key={xs.map((x) => x.got_at).join()}>
                <input type="hidden" name="back" value={here} /><input type="hidden" name="all" value={xs.map((x) => x.id).join()} />
                <div className="docs">{xs.map((x) => <label key={x.id}><input type="checkbox" name="got" value={x.id} defaultChecked={!!x.got_at} /><span>{x.name}{x.sent_at && !x.got_at && <small className="muted"> · gönderdim dedi, {fdate(localDate(x.sent_at))}</small>}</span></label>)}</div>
                <button className="ghost small" style={{ marginTop: 10 }}>Gelenleri kaydet</button>
              </form>
              {ask.length > 0 && <p style={{ margin: "10px 0 0" }}><WaButton href={waLink(xs[0].clients?.phone, docText(office.name, xs[0].clients, ask, ay + "-01", site))} label="Eksikleri iste" /></p>}
            </div>
          );
        })}
      </div>
      {!list.length && <div className="box"><p className="muted" style={{ margin: 0 }}>{rows.length ? "Bu süzgece uyan müvekkil yok." : "Bu dönem için evrak listesi yok. Müvekkil kartında her ay istediğin evrakı yaz, liste ay başında kendiliğinden açılır."}</p></div>}
    </>
  );
}
