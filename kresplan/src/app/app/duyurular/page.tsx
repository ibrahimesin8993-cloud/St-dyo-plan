import Link from "next/link";
import { requireSchool, type Klass } from "@/lib/school";
import { fdate, localDate } from "@/lib/util";
import { addAnnouncement } from "../actions";
import Flash from "../Flash";
import type { Ann } from "../parts";

export default async function Duyurular({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, office, myClass } = await requireSchool();
  const [{ data: anns }, { data: cls }, { data: kids }] = await Promise.all([
    supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(40),
    supabase.from("classes").select("*").order("sort").order("name"),
    supabase.from("children").select("id,class_id").eq("status", "aktif"),
  ]);
  const list = (anns ?? []) as Ann[], K = kids ?? [];
  const { data: reads } = list.length ? await supabase.from("announcement_reads").select("announcement_id,child_id").in("announcement_id", list.map((a) => a.id)) : { data: [] };
  const active = new Set(K.map((k) => k.id));
  const classes = ((cls ?? []) as Klass[]);
  const cn = new Map(classes.map((c) => [c.id, c.name]));
  const mine = classes.filter((c) => c.active && (!myClass || c.id === myClass));
  return (
    <>
      <Flash m={m} />
      <h1 style={{ fontSize: 26, marginBottom: 14 }}>Duyurular</h1>
      <div className="grid2">
        <div className="box">
          <h2>Yeni duyuru</h2>
          <form action={addAnnouncement}>
            <label>Kime<select name="class_id">{office && <option value="">Tüm okul</option>}{mine.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Başlık<input name="title" required minLength={2} maxLength={120} placeholder="Ör. Cuma günü oyuncak günü" /></label>
            <label>Metin<textarea name="body" required minLength={2} maxLength={2000} style={{ marginTop: 4 }} /></label>
            <label>Etkinlik tarihi (varsa)<input type="date" name="event_date" /></label>
            <button>Yayınla</button>
          </form>
          <p className="muted">Duyuru hemen velilerin sayfasında görünür. Tek bir çocuğu ilgilendiren konuları duyuruda yazma, velisine doğrudan yaz.</p>
        </div>
        <div className="box">
          <h2>Yayındakiler</h2>
          <ul className="list">
            {list.map((a) => {
              const to = K.filter((k) => !a.class_id || k.class_id === a.class_id).length;
              const seen = (reads ?? []).filter((r) => r.announcement_id === a.id && active.has(r.child_id)).length;
              return (
                <li key={a.id}>
                  <span><Link href={`/app/duyurular/${a.id}`}><b>{a.title}</b></Link><span className="muted" style={{ display: "block" }}>{fdate(localDate(a.created_at))} · {a.class_id ? cn.get(a.class_id) : "Tüm okul"}{a.event_date ? ` · etkinlik ${fdate(a.event_date)}` : ""}</span></span>
                  <span className={`tag ${to && seen >= to ? "g" : ""}`}>{seen}/{to} okudu</span>
                </li>
              );
            })}
            {!list.length && <li className="muted">Henüz duyuru yok</li>}
          </ul>
        </div>
      </div>
    </>
  );
}
