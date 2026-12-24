import Link from "next/link";
import { requireSchool, type Klass, type Summary } from "@/lib/school";
import { CHILD, RELATIONS, age, tl, today } from "@/lib/util";
import { addChild } from "../actions";
import Flash from "../Flash";
import { Tag, WaButton, msg } from "../parts";

const PAGE = 50;

export default async function Cocuklar({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; durum?: string; s?: string; sayfa?: string }> }) {
  const sp = await searchParams;
  const { supabase, school, office } = await requireSchool();
  const durum = sp.durum && (Object.hasOwn(CHILD, sp.durum) || sp.durum === "hepsi") ? sp.durum : "aktif";
  const page = Math.max(1, Math.round(Number(sp.sayfa)) || 1);
  const q = (sp.q ?? "").replace(/[%,()*\\"]/g, "").trim();
  const { data: cls } = await supabase.from("classes").select("*").order("sort").order("name");
  const classes = (cls ?? []) as Klass[];
  const cn = new Map(classes.map((c) => [c.id, c.name]));
  const sinif = classes.find((c) => c.id === sp.s)?.id ?? "";
  let query = supabase.from("child_summary").select("*", { count: "exact" }).order("name").range((page - 1) * PAGE, page * PAGE - 1);
  if (q) query = query.or(`name.ilike.%${q}%,guardian_name.ilike.%${q}%,guardian_phone.ilike.%${q}%`);
  else if (durum !== "hepsi") query = query.eq("status", durum);
  if (sinif) query = query.eq("class_id", sinif);
  const { data, count } = await query;
  const list = (data ?? []) as Summary[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const url = (o: Record<string, string>) => "/app/cocuklar?" + new URLSearchParams(Object.entries({ durum, s: sinif, q, ...o }).filter(([, v]) => v));
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Çocuklar <span className="muted">{count ?? 0}</span></h1>
        <form className="btns" role="search">
          <input name="q" defaultValue={q} placeholder="Çocuk, veli adı veya telefon" aria-label="Ara" style={{ width: 250 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      {office && (
        <details className="add">
          <summary className="btn">+ Yeni çocuk</summary>
          <div className="box">
            <form action={addChild}>
              <div className="fields">
                <label>Çocuğun adı soyadı<input name="name" required minLength={2} maxLength={100} /></label>
                <label>Doğum tarihi<input name="birth_date" type="date" max={today()} /></label>
                <label>Sınıf<select name="class_id"><option value="">Seçilmedi</option>{classes.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}{c.ages ? ` (${c.ages})` : ""} · {tl(c.monthly_fee)}</option>)}</select></label>
                <label>Başlama tarihi<input name="start_date" type="date" defaultValue={today()} /></label>
                <label>Veli adı soyadı<input name="g_name" required minLength={2} maxLength={100} /></label>
                <label>Yakınlığı<select name="g_relation">{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
                <label>Veli telefonu<input name="g_phone" type="tel" placeholder="05xx xxx xx xx" /></label>
                <label>Aylık ücret (₺)<input name="monthly_fee" type="number" min={0} step="0.01" placeholder="Boşsa sınıf ücreti" /></label>
              </div>
              <label className="check"><input type="checkbox" name="consent" /><span>Veliye <Link href="/yasal/veli" target="_blank">aydınlatma metni</Link> verildi; WhatsApp ile bilgilendirme izni alındı</span></label>
              <button>Çocuğu ekle</button>
            </form>
          </div>
        </details>
      )}
      <div className="chips">
        {[...Object.entries(CHILD).filter(([k]) => office || k !== "aday").map(([k, [v]]) => [k, v]), ["hepsi", "Hepsi"]].map(([k, v]) => <Link key={k} href={url({ durum: k, q: "" })} className={!q && k === durum ? "on" : ""}>{v}</Link>)}
        {classes.length > 1 && <span className="muted" style={{ alignSelf: "center" }}>Sınıf:</span>}
        {classes.length > 1 && [["", "Tümü"], ...classes.map((c) => [c.id, c.name])].map(([k, v]) => <Link key={k} href={url({ s: k })} className={k === sinif ? "on" : ""}>{v}</Link>)}
      </div>
      <div className="box scroll">
        <table>
          <thead><tr><th>Çocuk</th><th>Yaş</th><th>Sınıf</th><th>Veli</th>{office && <th>Bakiye</th>}<th></th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.child_id}>
                <td><Link href={`/app/cocuklar/${c.child_id}`}><b>{c.name}</b></Link> {(q || durum === "hepsi") && <Tag map={CHILD} value={c.status} />}</td>
                <td>{age(c.birth_date)}</td><td>{cn.get(c.class_id ?? "") ?? "–"}</td><td>{c.guardian_name ?? "–"}</td>
                {office && <td>{Number(c.overdue) > 0 ? <span className="tag r">{tl(c.overdue)} gecikti</span> : Number(c.balance) > 0 ? tl(c.balance) : Number(c.balance) < 0 ? `${tl(-c.balance)} alacaklı` : "Borcu yok"}</td>}
                <td><WaButton phone={c.guardian_phone} text={c.status === "aday" ? msg.hello(school.name, c.guardian_name, c.name) : `Merhaba ${(c.guardian_name ?? "").split(" ")[0]}, `} label="Yaz" /></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="muted">Kayıt yok.</td></tr>}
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
