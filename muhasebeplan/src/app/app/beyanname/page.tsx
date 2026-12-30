import Link from "next/link";
import { FILING_Q, members, requireOffice, siteUrl, type Filing } from "@/lib/office";
import { MONTHS, addMonth, fdate, isMonth, periodName, tl, today } from "@/lib/util";
import { extendFilings, updateFiling } from "../actions";
import Flash from "../Flash";
import { Assignee, DueTag, FilingActions, FilingTag } from "../parts";

export default async function Beyannameler({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, t = today(), ay = isMonth(sp.ay) ? sp.ay : t.slice(0, 7), [y, mo] = ay.split("-").map(Number);
  const { supabase, office, owner } = await requireOffice();
  await supabase.rpc("fill_office", { p_office: office.id });
  const [team, { data }, site] = await Promise.all([members(supabase), supabase.from("filings").select(FILING_Q).gte("due_on", ay + "-01").lt("due_on", addMonth(ay, 1) + "-01").order("due_on").order("name").limit(5000), siteUrl()]);
  const all = (data ?? []) as Filing[], types = [...new Set(all.map((x) => x.name))], tur = types.includes(sp.tur ?? "") ? sp.tur! : "", durum = ["acik", "verildi", "bildir"].includes(sp.durum ?? "") ? sp.durum! : "";
  const byType = all.filter((x) => (!tur || x.name === tur) && x.status !== "yok"), untold = (x: Filing) => x.status === "verildi" && Number(x.amount) > 0 && !x.told_at;
  const list = all.filter((x) => (!tur || x.name === tur) && (durum === "acik" ? ["bekliyor", "hazir"].includes(x.status) : durum === "verildi" ? x.status === "verildi" : durum === "bildir" ? untold(x) : true));
  const q = (o: Record<string, string>) => { const p = new URLSearchParams({ ay, ...(tur && { tur }), ...(durum && { durum }), ...o }); for (const [k, v] of [...p]) if (!v) p.delete(k); return `/app/beyanname?${p}`; };
  const groups = new Map<string, Filing[]>(); for (const x of list) { const k = `${x.due_on}|${x.duty_type_id}|${x.period}|${x.name}`; groups.set(k, [...(groups.get(k) ?? []), x]); }
  const pending = [...new Map(all.filter((x) => ["bekliyor", "hazir"].includes(x.status) && x.duty_type_id).map((x) => [`${x.duty_type_id}|${x.period}`, `${x.name}, ${periodName(x.period, x.every)}`]))], here = q({});
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1>{MONTHS[mo - 1]} {y} beyannameleri</h1>
        <div className="btns"><Link className="btn ghost" href={q({ ay: addMonth(ay, -1), tur: "" })} aria-label="Önceki ay">←</Link><Link className="btn ghost" href="/app/beyanname">Bu ay</Link><Link className="btn ghost" href={q({ ay: addMonth(ay, 1), tur: "" })} aria-label="Sonraki ay">→</Link></div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Verilecek</span><b>{byType.filter((x) => x.status !== "verildi").length}</b><span>{byType.filter((x) => x.status === "hazir").length} tanesi hazır</span></div>
        <div className="kpi"><span>Verildi</span><b>{byType.filter((x) => x.status === "verildi").length}</b><span>toplam {byType.length}</span></div>
        <div className="kpi"><span>Çıkan vergi</span><b>{tl(byType.reduce((a, x) => a + (x.status === "verildi" ? Number(x.amount ?? 0) : 0), 0))}</b></div>
        <div className="kpi"><span>Tutarı bildirilmedi</span><b>{byType.filter(untold).length}</b><span><Link href={q({ durum: "bildir" })}>göster</Link></span></div>
      </div>
      {types.length > 1 && <div className="chips"><Link className={tur ? "" : "on"} href={q({ tur: "" })}>Bütün beyannameler</Link>{types.map((x) => <Link key={x} className={x === tur ? "on" : ""} href={q({ tur: x })}>{x}</Link>)}</div>}
      <div className="chips">{[["", "Hepsi"], ["acik", "Verilecek"], ["verildi", "Verildi"], ["bildir", "Tutarı bildirilecek"]].map(([k, l]) => <Link key={k} className={durum === k ? "on" : ""} href={q({ durum: k })}>{l}</Link>)}</div>
      {[...groups].map(([k, xs]) => (
        <div className="box" key={k}>
          <h2>{xs[0].name} <span className="muted">{periodName(xs[0].period, xs[0].every)} · son gün {fdate(xs[0].due_on, true)}</span> <DueTag d={xs[0].due_on} done={xs.every((x) => ["verildi", "yok"].includes(x.status))} /></h2>
          {xs.sort((a, b) => (a.clients?.name ?? "").localeCompare(b.clients?.name ?? "", "tr")).map((x) => (
            <div className="frow" key={x.id}>
              <span><Link href={`/app/muvekkiller/${x.client_id}`}><b>{x.clients?.name}</b></Link>{(x.assignee || x.note) && <><br /><span className="muted">{[team.find((u) => u.user_id === x.assignee)?.name, x.note].filter(Boolean).join(" · ")}</span></>}</span>
              <span><FilingTag s={x.status} /></span>
              <div>
                <FilingActions x={x} back={here} office={office.name} site={site} />
                <details><summary className="more">Ayrıntı</summary>
                  <form action={updateFiling} key={JSON.stringify(x)}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="back" value={here} />
                    <div className="fields"><label>Son gün<input type="date" name="due_on" required defaultValue={x.due_on} /></label><label>Tutar (₺)<input type="number" name="amount" min={0} step="0.01" defaultValue={x.amount ?? ""} /></label><label>Son ödeme<input type="date" name="pay_on" defaultValue={x.pay_on ?? ""} /></label><Assignee team={team} value={x.assignee} /><label>Not<input name="note" maxLength={300} defaultValue={x.note ?? ""} /></label></div>
                    <button className="ghost">Kaydet</button></form>
                </details>
              </div>
            </div>
          ))}
        </div>
      ))}
      {!list.length && <div className="box"><p className="muted" style={{ margin: 0 }}>{all.length ? "Bu süzgece uyan beyanname yok." : "Bu ay için beyanname yok. Müvekkil kartında hangi beyannameleri verdiğini işaretle; son günü 60 gün içinde olanlar burada açılır."}</p></div>}
      <div className="grid2">
        {pending.length > 0 && (
          <div className="box">
            <h2>Süre uzatıldı mı?</h2>
            <p className="muted">GİB süreyi uzattığında yeni tarihi bir kez yaz, bekleyen bütün müvekkillerde değişir.</p>
            <form action={extendFilings} className="grid"><label>Beyanname<select name="group">{pending.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label><label>Yeni son gün<input type="date" name="due" required min={t} /></label><button className="ghost">Hepsini değiştir</button></form>
          </div>
        )}
        <div className="box">
          <h2>Beyanname türleri</h2>
          <p className="muted">Son günler türün ayarından hesaplanır; tatile gelirse ilk iş gününe kayar. Kanun değişirse {owner ? "buradan" : "büro sahibi"} güncelle{owner ? "" : "r"}. GİB vergi takvimiyle karşılaştırmayı unutma.</p>
          <Link className="btn ghost" href="/app/beyanname/turler">Türleri ve günleri gör</Link>
        </div>
      </div>
    </>
  );
}
