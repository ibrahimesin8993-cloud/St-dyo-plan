import Link from "next/link";
import { requireCenter } from "@/lib/center";
import { tl, today } from "@/lib/util";
import { addStudent } from "../actions";
import Flash from "../Flash";
import { balances } from "../parts";

const TABS: [string, string][] = [["aktif", "Aktif"], ["aday", "Aday / ön kayıt"], ["ayrildi", "Ayrılan"], ["hepsi", "Hepsi"]];

export default async function Ogrenciler({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; d?: string; g?: string }> }) {
  const { m, q, d, g } = await searchParams;
  const durum = TABS.some(([k]) => k === d) ? d! : "aktif";
  const { supabase } = await requireCenter();
  let query = supabase.from("students").select("*").order("name");
  if (durum !== "hepsi") query = query.eq("status", durum);
  if (q) {
    const x = q.replace(/[%,()]/g, "");
    query = query.or(`name.ilike.%${x}%,parent_name.ilike.%${x}%,parent_phone.ilike.%${x}%,phone.ilike.%${x}%`);
  }
  const t = today();
  const [{ data: students }, { data: groups }, { data: enr }, { data: inst }, { data: pays }] = await Promise.all([
    query,
    supabase.from("groups").select("id,name,capacity").eq("active", true).order("name"),
    supabase.from("enrollments").select("student_id,group_id,status").neq("status", "ayrildi"),
    supabase.from("installments").select("student_id,amount,due_date").lte("due_date", t),
    supabase.from("payments").select("student_id,amount"),
  ]);
  const gname = new Map((groups ?? []).map((x) => [x.id, x.name]));
  const bal = balances(inst ?? [], pays ?? [], t);
  const gs = (sid: string) => (enr ?? []).filter((e) => e.student_id === sid).map((e) => gname.get(e.group_id) + (e.status === "talep" ? " (talep)" : "")).filter(Boolean);
  const qs = (k: string) => `/app/ogrenciler?d=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  return (
    <>
      <Flash m={m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Öğrenciler <span className="muted">({students?.length ?? 0})</span></h1>
        <form style={{ display: "flex", gap: 8 }}>
          <input type="hidden" name="d" value={durum} />
          <input name="q" defaultValue={q} placeholder="Öğrenci, veli veya telefon" style={{ width: 240 }} />
          <button className="ghost">Ara</button>
        </form>
      </div>
      <div className="chips">
        {TABS.map(([k, label]) => <Link key={k} className={k === durum ? "on" : ""} href={qs(k)}>{label}</Link>)}
      </div>
      <details className="add" open={!!g}>
        <summary className="btn">+ Yeni öğrenci</summary>
        <div className="box">
          <form action={addStudent}>
            <input type="hidden" name="back" value="/app/ogrenciler" />
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <label>Öğrenci adı soyadı<input name="name" required /></label>
              <label>Sınıf / seviye<input name="grade" placeholder="8. sınıf, A2..." /></label>
              <label>Okulu<input name="school" /></label>
              <label>Doğum tarihi<input name="birth_date" type="date" /></label>
              <label>Veli adı soyadı<input name="parent_name" /></label>
              <label>Veli telefonu<input name="parent_phone" type="tel" placeholder="05xx xxx xx xx" /></label>
              <label>Öğrenci telefonu<input name="phone" type="tel" /></label>
              <label>E-posta<input name="email" type="email" /></label>
              <label>Grup
                <select name="group_id" defaultValue={g ?? ""}>
                  <option value="">Şimdilik gruba ekleme</option>
                  {(groups ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </label>
              <label>İdari not<input name="note" placeholder="Ör. servisle geliyor" /></label>
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" name="consent" required />
              <span>Veliyi (18 yaş üstüyse öğrenciyi) KVKK kapsamında aydınlattım ve WhatsApp ile bilgilendirme için onayını aldım. <Link href="/yasal/veli" target="_blank">Örnek metin</Link></span>
            </label>
            <button style={{ marginTop: 10 }}>Öğrenciyi kaydet</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Öğrenci</th><th>Sınıf</th><th>Veli</th><th>Veli telefonu</th><th>Gruplar</th><th>Bakiye</th></tr></thead>
          <tbody>
            {(students ?? []).map((s) => {
              const b = bal.get(s.id) ?? 0;
              return (
                <tr key={s.id}>
                  <td><Link href={`/app/ogrenciler/${s.id}`}>{s.name}</Link>{s.source === "online" && <span className="tag" style={{ marginLeft: 6 }}>online</span>}</td>
                  <td>{s.grade ?? "–"}</td>
                  <td>{s.parent_name ?? "–"}</td>
                  <td>{s.parent_phone ?? "–"}</td>
                  <td>{gs(s.id).join(", ") || "–"}</td>
                  <td>{b > 0 ? <span className="tag r">{tl(b)} gecikmiş</span> : b < 0 ? <span className="tag g">{tl(-b)} avans</span> : "–"}</td>
                </tr>
              );
            })}
            {!students?.length && <tr><td colSpan={6} className="muted">{q ? "Sonuç yok." : "Bu listede öğrenci yok."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
