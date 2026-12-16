import Link from "next/link";
import { requireStudio } from "@/lib/studio";
import { fdate, tl, today } from "@/lib/util";
import { addMember } from "../actions";
import Flash from "../Flash";

export default async function Uyeler({ searchParams }: { searchParams: Promise<{ q?: string; m?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireStudio();
  const t = today();
  let query = supabase.from("members").select("id,name,phone").order("name");
  const q = (sp.q || "").trim();
  if (q) query = query.or(`name.ilike.%${q.replace(/[%,()]/g, "")}%,phone.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const [{ data: members }, { data: ms }] = await Promise.all([query, supabase.from("membership_summary").select("*")]);
  const all = ms ?? [];
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <form style={{ display: "flex", gap: 8, flex: "1 1 280px", maxWidth: 420 }}>
          <input name="q" placeholder="Ad veya telefon ara" defaultValue={q} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <details className="add">
        <summary className="btn">+ Üye ekle</summary>
        <div className="box">
          <form action={addMember} className="grid">
            <label>Ad soyad<input name="name" required /></label>
            <label>Telefon<input name="phone" inputMode="tel" /></label>
            <label>Not (sağlık durumu, tercih)<input name="note" /></label>
            <button>Kaydet</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Üye</th><th>Telefon</th><th>Paket</th><th>Kalan</th><th>Borç</th></tr></thead>
          <tbody>
            {(members ?? []).map((m) => {
              const mine = all.filter((x) => x.member_id === m.id);
              const cur = mine.filter((x) => x.end_date >= t).sort((a, b) => (a.start_date < b.start_date ? -1 : 1))[0];
              const debt = mine.reduce((a, x) => a + Math.max(0, Number(x.price) - Number(x.paid)), 0);
              const left = cur ? cur.credits - cur.used : 0;
              return (
                <tr key={m.id}>
                  <td><Link href={`/app/uyeler/${m.id}`}>{m.name}</Link></td>
                  <td>{m.phone}</td>
                  <td>{cur ? <>{cur.name} <span className="muted">· bitiş {fdate(cur.end_date)}</span></> : <span className="tag">Paket yok</span>}</td>
                  <td>{cur && <span className={"tag" + (left <= 1 ? " w" : "")}>{left}/{cur.credits}</span>}</td>
                  <td>{debt ? <span className="tag r">{tl(debt)}</span> : <span className="tag g">Yok</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!members?.length && <p className="muted">{q ? "Üye bulunamadı." : "Henüz üye yok. Yukarıdan ilk üyeni ekle."}</p>}
      </div>
    </>
  );
}
