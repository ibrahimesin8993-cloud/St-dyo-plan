import Link from "next/link";
import { requireSchool, type Summary } from "@/lib/school";
import { STUDENT, docsFor, fdate, isMinor, tl } from "@/lib/util";
import { addStudent } from "../actions";
import Flash from "../Flash";
import { Tag } from "../parts";

const PAGE = 50;

export default async function Kursiyerler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; durum?: string; s?: string }> }) {
  const sp = await searchParams;
  const { supabase, office } = await requireSchool();
  const durum = sp.durum && (sp.durum in STUDENT || sp.durum === "hepsi") ? sp.durum : "aktif";
  const page = Math.max(1, Math.round(Number(sp.s)) || 1);
  const q = (sp.q ?? "").replace(/[%,()*\\"]/g, "").trim();
  let query = supabase.from("students").select("*", { count: "exact" }).order("name").range((page - 1) * PAGE, page * PAGE - 1);
  if (q) query = query.or(`name.ilike.%${q}%,phone.ilike.%${q}%,term.ilike.%${q}%`);
  else if (durum !== "hepsi") query = query.eq("status", durum);
  const [{ data: rows, count }, { data: packages }] = await Promise.all([
    query,
    supabase.from("packages").select("id,name,price").eq("active", true).order("sort").order("name"),
  ]);
  const list = rows ?? [];
  const { data: sums } = list.length ? await supabase.from("student_summary").select("*").in("student_id", list.map((x) => x.id)) : { data: [] };
  const sm = new Map(((sums ?? []) as Summary[]).map((x) => [x.student_id, x]));
  const href = (o: Record<string, string>) => "/app/kursiyerler?" + new URLSearchParams({ ...(q ? { q } : { durum }), ...o }).toString();
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Kursiyerler <span className="muted">({count ?? 0})</span></h1>
        <form style={{ display: "flex", gap: 8 }}>
          <input name="q" defaultValue={q} placeholder="Ad, telefon veya dönem ara" aria-label="Kursiyer ara" style={{ width: 240 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <div className="chips">
        {[...Object.entries(STUDENT).map(([k, [v]]) => [k, v]), ["hepsi", "Hepsi"]].map(([k, v]) => (
          <Link key={k} className={!q && k === durum ? "on" : ""} href={`/app/kursiyerler?durum=${k}`}>{v}</Link>
        ))}
      </div>
      {office && (
        <details className="add">
          <summary className="btn">+ Yeni kursiyer</summary>
          <div className="box">
            {packages?.length ? (
              <form action={addStudent}>
                <div className="fields">
                  <label>Ad soyad<input name="name" required minLength={2} /></label>
                  <label>Telefon<input name="phone" type="tel" placeholder="05xx xxx xx xx" /></label>
                  <label>Paket<select name="package_id">{packages.map((p) => <option key={p.id} value={p.id}>{p.name} · {tl(p.price)}</option>)}</select></label>
                  <label>Dönem<input name="term" placeholder="Ör. Ocak 2027" /></label>
                  <label>Doğum tarihi<input name="birth_date" type="date" /></label>
                  <label>E-posta<input name="email" type="email" /></label>
                  <label>Veli adı (18 yaş altı)<input name="guardian_name" /></label>
                  <label>Veli telefonu<input name="guardian_phone" type="tel" /></label>
                </div>
                <label>İdari not<input name="note" maxLength={500} placeholder="Sağlık veya sabıka bilgisi yazmayın" /></label>
                <label className="check">
                  <input type="checkbox" name="consent" />
                  <span>Kursiyeri (18 yaş altıysa velisini) aydınlattım; WhatsApp ile bilgilendirme almayı kabul etti. <Link href="/yasal/kursiyer" target="_blank">Aydınlatma metni</Link></span>
                </label>
                <button>Kursiyeri ekle</button>
              </form>
            ) : <p className="muted">Önce <Link href="/app/tanimlar">Tanımlar</Link> sayfasından bir kurs paketi ekle.</p>}
          </div>
        </details>
      )}
      <div className="box scroll">
        <table>
          <thead><tr><th>Ad soyad</th><th>Sınıf</th><th>Dönem</th>{office && <th>Evrak</th>}<th>Teorik</th><th>Direksiyon dersi</th><th>Direksiyon sınavı</th>{office && <th>Kalan ödeme</th>}</tr></thead>
          <tbody>
            {list.map((c) => {
              const x = sm.get(c.id);
              const need = docsFor(isMinor(c)).length;
              const left = Number(x?.total ?? 0) - Number(x?.paid ?? 0);
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/kursiyerler/${c.id}`}>{c.name}</Link> {c.status !== "aktif" && <Tag map={STUDENT} value={c.status} />}{c.source === "online" && c.status === "aday" && <span className="muted"> online, {fdate(c.created_at)}</span>}</td>
                  <td>{c.license}</td>
                  <td>{c.term}</td>
                  {office && <td>{(x?.docs ?? 0) >= need ? <span className="tag g">Tamam</span> : <span className="tag w">{x?.docs ?? 0} / {need}</span>}</td>}
                  <td>{x?.theory_passed ? <span className="tag g">Geçti</span> : x?.theory_used ? <span className="tag r">{x.theory_used} hak kullanıldı</span> : "–"}</td>
                  <td>{x?.done ?? 0} / {c.drive_hours}{x?.planned ? <span className="muted"> (+{x.planned} planlı)</span> : null}</td>
                  <td>{x?.drive_passed ? <span className="tag g">Geçti</span> : x?.drive_used ? <span className="tag r">{x.drive_used} hak kullanıldı</span> : "–"}</td>
                  {office && <td>{left > 0 ? tl(left) : left < 0 ? `${tl(-left)} fazla` : "–"}{Number(x?.overdue ?? 0) > 0 && <> <span className="tag r">{tl(x!.overdue)} gecikti</span></>}</td>}
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={8} className="muted">{q ? "Sonuç yok." : "Bu listede kursiyer yok."}</td></tr>}
          </tbody>
        </table>
      </div>
      {(count ?? 0) > PAGE && (
        <div className="btns" style={{ alignItems: "center" }}>
          {page > 1 && <Link className="btn ghost" href={href({ s: String(page - 1) })}>← Önceki</Link>}
          <span className="muted">Sayfa {page} / {Math.ceil((count ?? 0) / PAGE)}</span>
          {page * PAGE < (count ?? 0) && <Link className="btn ghost" href={href({ s: String(page + 1) })}>Sonraki →</Link>}
        </div>
      )}
    </>
  );
}
