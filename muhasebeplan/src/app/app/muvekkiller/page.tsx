import Link from "next/link";
import { requireOffice, type Client, type DutyType, type Meeting, type Stats } from "@/lib/office";
import { UUID, fdate, hasTax, tl, today } from "@/lib/util";
import { addClient } from "../actions";
import Flash from "../Flash";
import { DutyPicks } from "./duties";

const DOCS = ["Satış faturaları", "Alış ve gider faturaları", "Banka ekstresi", "Yazarkasa Z raporları"];
export default async function Muvekkiller({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, { supabase, office } = await requireOffice(), tax = hasTax(office.kind);
  let query = supabase.from("clients").select("*").order("name").eq("active", sp.f !== "ayrilan");
  const qq = (sp.q ?? "").replace(/[%,()*"\\]/g, "").trim(), digits = qq.replace(/\D/g, "").replace(/^(90|0)/, "");
  if (qq) query = query.or([`name.ilike.%${qq}%`, `contact.ilike.%${qq}%`, ...(digits.length >= 3 ? [`phone_key.ilike.%${digits}%`, `tax_no.ilike.%${digits}%`] : [])].join(","));
  const [{ data: cs }, { data: st }, { data: ds }, { data: mt }] = await Promise.all([query, supabase.from("client_stats").select("*"), supabase.from("duty_types").select("*").eq("active", true).order("sort").order("name"), UUID.test(sp.gorusme ?? "") ? supabase.from("meetings").select("*").eq("id", sp.gorusme!).maybeSingle() : { data: null }]);
  const stats = new Map(((st ?? []) as Stats[]).map((x) => [x.client_id, x])), from = mt as Meeting | null;
  const list = ((cs ?? []) as Client[]).filter((c) => (sp.f === "borc" ? Number(stats.get(c.id)?.overdue) > 0 : sp.f === "evrak" ? Number(stats.get(c.id)?.missing_docs) > 0 : true));
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1>Müvekkiller <span className="muted">{list.length}</span></h1>
        <form style={{ display: "flex", gap: 8 }}><input name="q" defaultValue={sp.q} placeholder="Ad, telefon ya da vergi no" aria-label="Müvekkil ara" style={{ width: 240 }} /><button className="ghost">Ara</button></form>
      </div>
      <div className="chips">{[["", "Hepsi"], ["borc", "Ücreti gecikenler"], ...(tax ? [["evrak", "Evrakı eksik"]] : []), ["ayrilan", "Ayrılanlar"]].map(([k, l]) => <Link key={k} className={(sp.f ?? "") === k ? "on" : ""} href={k ? `/app/muvekkiller?f=${k}` : "/app/muvekkiller"}>{l}</Link>)}</div>
      <details className="add" id="yeni" open={!!from || (!list.length && !sp.q && !sp.f)}>
        <summary className="btn">+ Yeni müvekkil</summary>
        <div className="box">
          <form action={addClient}>
            {from && <><input type="hidden" name="meeting" value={from.id} /><p className="note">{from.name} ile görüşmeden geldi. Bilgileri tamamla.</p></>}
            <div className="fields">
              <label>Tür<select name="kind" defaultValue={tax ? "tuzel" : "gercek"}><option value="tuzel">Şirket, dernek, kurum</option><option value="gercek">Şahıs</option></select></label>
              <label>Ad soyad ya da unvan<input name="name" required minLength={2} maxLength={160} defaultValue={from?.name} /></label>
              <label>Yetkili kişi<input name="contact" maxLength={100} placeholder="Şirketse" /></label>
              <label>Telefon (WhatsApp)<input name="phone" type="tel" maxLength={30} placeholder="05xx xxx xx xx" defaultValue={from?.phone ?? ""} /></label>
              <label>E-posta<input name="email" type="email" maxLength={200} /></label>
              <label>Vergi no / T.C. kimlik no<input name="tax_no" inputMode="numeric" maxLength={11} /></label>
              <label>Vergi dairesi<input name="tax_office" maxLength={60} /></label>
              <label>Hizmet başlangıcı<input type="date" name="since" defaultValue={today()} required /></label>
              <label>Aylık ücret (₺, KDV hariç brüt)<input type="number" name="monthly_fee" min={0} step="0.01" placeholder="0 = aylık ücret yok" /></label>
              <label>Önceki dönemden borcu (₺)<input type="number" name="opening" min={0} step="0.01" placeholder="Yoksa boş bırak" /></label>
            </div>
            <label className="check"><input type="checkbox" name="withhold" defaultChecked={tax} /><span>Ücretten %{Number(office.withhold_rate).toLocaleString("tr-TR")} stopaj keser (şirket, işyeri sahibi)</span></label>
            {tax && <><DutyPicks list={(ds ?? []) as DutyType[]} /><label>Her ay istenen evrak (her satıra bir tane)<textarea name="doc_list" rows={4} defaultValue={DOCS.join("\n")} /></label></>}
            <label>Not (sağlık, ceza bilgisi yazma)<input name="note" maxLength={500} /></label>
            <label className="check"><input type="checkbox" name="consent" defaultChecked={!!from && from.source === "online"} /><span>Müvekkili aydınlattım; WhatsApp ile yazılmasını kabul etti. <Link href="/yasal/muvekkil" target="_blank">Aydınlatma metni</Link></span></label>
            <button>Müvekkili ekle</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Müvekkil</th><th>Telefon</th>{tax && <><th>Sıradaki beyanname</th><th>Evrak</th></>}<th className="r">Aylık ücret</th><th className="r">Bakiye</th></tr></thead>
          <tbody>
            {list.map((c) => {
              const x = stats.get(c.id), b = Number(x?.balance ?? 0);
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/muvekkiller/${c.id}`}><b>{c.name}</b></Link>{c.contact && <span className="muted"> {c.contact}</span>}</td><td>{c.phone}</td>
                  {tax && <><td>{x?.next_due ? fdate(x.next_due) : "–"}</td><td>{Number(x?.missing_docs) > 0 ? <span className="tag w">{x!.missing_docs} eksik</span> : "–"}</td></>}
                  <td className="r">{Number(c.monthly_fee) > 0 ? tl(c.monthly_fee) : "–"}</td>
                  <td className="r">{b > 0 ? <>{tl(b)}{Number(x?.overdue) > 0 && <> <span className="tag r">gecikti</span></>}</> : b < 0 ? <span className="tag g">{tl(-b)} avans</span> : "–"}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={6} className="muted">{sp.q || sp.f ? "Sonuç yok." : "Henüz müvekkil yok."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
