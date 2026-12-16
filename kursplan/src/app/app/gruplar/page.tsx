import Link from "next/link";
import { requireCenter, type Group } from "@/lib/center";
import { daysText, hhmm, tl } from "@/lib/util";
import { addGroup } from "../actions";
import Flash from "../Flash";
import GroupFields from "./GroupForm";

export default async function Gruplar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase } = await requireCenter();
  const [{ data: groups }, { data: enr }] = await Promise.all([
    supabase.from("groups").select("*").order("active", { ascending: false }).order("name"),
    supabase.from("enrollments").select("group_id,status").in("status", ["talep", "aktif"]),
  ]);
  const count = (id: string, st: string) => (enr ?? []).filter((e) => e.group_id === id && e.status === st).length;
  const list = (groups ?? []) as Group[];
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 26, marginBottom: 12 }}>Sınıflar ve gruplar</h1>
      <p className="muted">Her grup bir sınıf, etüt grubu ya da birebir özel ders olabilir. Birebir ders için kontenjanı 1 yap.</p>
      <details className="add" open={!list.length}>
        <summary className="btn">+ Yeni grup</summary>
        <div className="box">
          <form action={addGroup}>
            <GroupFields />
            <button>Grubu oluştur</button>
          </form>
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Grup</th><th>Öğretmen</th><th>Günler</th><th>Saat</th><th>Doluluk</th><th>Aylık</th></tr></thead>
          <tbody>
            {list.map((g) => {
              const a = count(g.id, "aktif"), t = count(g.id, "talep");
              return (
                <tr key={g.id} style={{ opacity: g.active ? 1 : 0.5 }}>
                  <td><Link href={`/app/gruplar/${g.id}`}>{g.name}</Link>{g.subject && <span className="muted"> · {g.subject}</span>}{!g.active && <span className="tag" style={{ marginLeft: 6 }}>kapalı</span>}</td>
                  <td>{g.teacher ?? "–"}</td>
                  <td>{daysText(g.days)}</td>
                  <td>{hhmm(g.start_time)}–{hhmm(g.end_time)}</td>
                  <td>{a}/{g.capacity}{t > 0 && <span className="tag w" style={{ marginLeft: 6 }}>{t} talep</span>}</td>
                  <td>{tl(g.monthly_fee)}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={6} className="muted">Henüz grup yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
