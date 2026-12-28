import Link from "next/link";
import { requireFirm, siteUrl, type Device, type Due, type Job, type Warranty } from "@/lib/firm";
import { addDays, fdate, localDate, months, today, ydate } from "@/lib/util";
import Flash from "../Flash";
import { WaButton, careText } from "../parts";

/** Garanti talepleri, bakımı gelen cihazlar ve süren garantiler */
export default async function Garanti({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; f?: string }> }) {
  const { m, q, f } = await searchParams;
  const { supabase, firm } = await requireFirm();
  const t = today(), soon = addDays(t, 45);
  const [{ data: ws }, { data: cs }, { data: cl }, { data: wj }, { data: dd }, { data: ds }, site] = await Promise.all([
    f === "biten" ? supabase.from("warranties").select("*").lt("until", t).order("until", { ascending: false }).limit(200) : supabase.from("warranties").select("*").gte("until", t).order("until").limit(500),
    supabase.from("customers").select("id,name,phone"),
    supabase.from("jobs").select("*").not("claim_at", "is", null).order("claim_at"),
    supabase.from("jobs").select("warranty_of,created_at").not("warranty_of", "is", null).neq("status", "iptal"),
    supabase.from("device_due").select("*").eq("active", true).not("due", "is", null).lte("due", soon).order("due"),
    supabase.from("devices").select("*").eq("active", true),
    siteUrl(),
  ]);
  const who = new Map((cs ?? []).map((c) => [c.id as string, c as { name: string; phone: string | null }])), dev = new Map(((ds ?? []) as Device[]).map((d) => [d.id, d])), due = (dd ?? []) as Due[];
  const claims = ((cl ?? []) as Job[]).filter((j) => !(wj ?? []).some((x) => x.warranty_of === j.id && new Date(x.created_at) >= new Date(j.claim_at!)));
  const qq = (q ?? "").trim().toLocaleLowerCase("tr"), list = ((ws ?? []) as Warranty[]).filter((w) => !qq || [w.name, w.serial, who.get(w.customer_id)?.name, who.get(w.customer_id)?.phone].some((x) => x?.toLocaleLowerCase("tr").includes(qq)));
  return (
    <>
      <Flash m={m} />
      <h1 style={{ marginBottom: 14 }}>Garanti ve bakım</h1>
      {claims.length > 0 && (
        <div className="box alert">
          <h2>Garanti talepleri <span className="muted">{claims.length}</span></h2>
          <ul className="list">{claims.map((j) => <li key={j.id}><span><Link href={`/app/is/${j.id}`}><b>{who.get(j.customer_id)?.name}</b></Link> <span className="muted">{j.title}, {fdate(localDate(j.finished_at!))} bitti</span><br />“{j.claim_note}”</span><Link className="btn small" href={`/app/yeni?garanti=${j.id}`}>Garanti işi aç</Link></li>)}</ul>
        </div>
      )}
      <div className="box">
        <h2>Bakım zamanı <span className="muted">önümüzdeki 45 gün</span></h2>
        <ul className="list">
          {due.map((d) => {
            const x = dev.get(d.device_id), c = who.get(d.customer_id);
            return (
              <li key={d.device_id}>
                <span><Link href={`/app/musteriler/${d.customer_id}`}><b>{c?.name}</b></Link> {x?.name} <span className="muted">son bakım {ydate(d.last_done)}, {d.due! < t ? "geçti" : "zamanı"}: {ydate(d.due)}</span> {d.due! < t && !d.planned && <span className="tag r">gecikti</span>}</span>
                {d.planned ? <span className="tag g">iş açıldı</span> : <span className="btns" style={{ alignItems: "center" }}><WaButton phone={c?.phone} text={careText(firm.name, c?.name ?? "", x?.name ?? "cihazınız", firm.booking_enabled ? `${site}/r/${firm.slug}` : "")} label="Hatırlat" /><Link className="btn small" href={`/app/yeni?cihaz=${d.device_id}`}>İş aç</Link></span>}
              </li>
            );
          })}
        </ul>
        {!due.length && <p className="muted">Bakımı gelen cihaz yok. Müşteri kartından klima, kombi gibi cihazları ve bakım aralığını ekle; zamanı gelince burada çıkar.</p>}
      </div>
      <div className="row" style={{ marginTop: 22 }}>
        <div className="chips" style={{ margin: 0 }}><Link className={f !== "biten" ? "on" : ""} href="/app/garanti">Süren garantiler</Link><Link className={f === "biten" ? "on" : ""} href="/app/garanti?f=biten">Süresi bitenler</Link></div>
        <form style={{ display: "flex", gap: 8 }}>{f && <input type="hidden" name="f" value={f} />}<input name="q" defaultValue={q} placeholder="Müşteri, ürün, seri no" style={{ width: 230 }} /><button className="ghost">Ara</button></form>
      </div>
      <div className="box scroll">
        <table>
          <thead><tr><th>Müşteri</th><th>Garanti</th><th>Seri no</th><th>Başlangıç</th><th>Bitiş</th><th></th></tr></thead>
          <tbody>
            {list.map((w) => (
              <tr key={w.job_id + w.item_id}>
                <td><Link href={`/app/musteriler/${w.customer_id}`}>{who.get(w.customer_id)?.name}</Link></td><td><Link href={`/app/is/${w.job_id}`}>{w.name}</Link> <span className="tag">{w.kind === "urun" ? "ürün" : "işçilik"}, {months(w.months)}</span></td><td>{w.serial ?? "–"}</td>
                <td>{ydate(w.starts)}</td><td>{ydate(w.until)} {w.until >= t && w.until <= addDays(t, 30) && <span className="tag w">bitiyor</span>}</td><td>{w.until >= t && <Link href={`/app/yeni?garanti=${w.job_id}`}>Garanti işi aç</Link>}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="muted">{q ? "Sonuç yok." : "Kayıt yok. Garantisi olan iş bitince buraya kendiliğinden düşer."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
