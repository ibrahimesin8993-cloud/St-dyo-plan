import Link from "next/link";
import { requireSchool, type Klass, type Summary } from "@/lib/school";
import { fdate, localDate, monthName, nextBirthday, tl, today, weekday } from "@/lib/util";
import Flash from "./Flash";
import { WaButton, msg, type Ann, type Att } from "./parts";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, school, office, myClass } = await requireSchool();
  const t = today(), month = t.slice(0, 8) + "01";
  const [{ data: kids }, { data: cls }, { data: att }, { data: anns }, { data: pays }, { data: dues }, { data: debt }] = await Promise.all([
    supabase.from("child_summary").select("*").in("status", ["aday", "aktif"]).order("name"),
    supabase.from("classes").select("*").eq("active", true).order("sort").order("name"),
    supabase.from("attendance").select("*").eq("date", t),
    supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(4),
    supabase.from("payments").select("amount").gte("date", month),
    supabase.from("dues").select("child_id").eq("kind", "aidat").eq("period", month),
    supabase.from("child_summary").select("*").gt("overdue", 0).order("overdue", { ascending: false }),
  ]);
  const K = (kids ?? []) as Summary[], active = K.filter((k) => k.status === "aktif");
  const leads = K.filter((k) => k.status === "aday").sort((a, b) => b.created_at.localeCompare(a.created_at));
  const classes = ((cls ?? []) as Klass[]).filter((c) => !myClass || c.id === myClass);
  const A = new Map(((att ?? []) as Att[]).map((a) => [a.child_id, a]));
  const here = active.filter((k) => A.get(k.child_id)?.status === "geldi");
  const inside = here.filter((k) => !A.get(k.child_id)?.out_time);
  const absent = active.filter((k) => A.get(k.child_id)?.status === "gelmedi");
  const debts = (debt ?? []) as Summary[];
  const births = active.map((k) => ({ k, d: nextBirthday(k.birth_date, 7) })).filter((x) => x.d).sort((a, b) => a.d!.localeCompare(b.d!));
  const open = school.work_days.includes(weekday(t));
  return (
    <>
      <Flash m={m} />
      <div className="kpis">
        <div className="kpi"><span>Bugün gelen</span><b>{here.length} / {active.length}</b><span>{inside.length} çocuk şu an okulda</span></div>
        {office && <>
          <div className="kpi"><span>Yeni ön kayıt</span><b>{leads.length}</b></div>
          <div className="kpi"><span>Bu ay tahsilat</span><b>{tl((pays ?? []).reduce((a, p) => a + Number(p.amount), 0))}</b></div>
          <div className="kpi"><span>Gecikmiş alacak</span><b>{tl(debts.reduce((a, d) => a + Number(d.overdue), 0))}</b></div>
        </>}
      </div>
      {!active.length && office && <div className="note">Başlamak için <Link href="/app/siniflar">sınıflarını</Link> düzenle, sonra <Link href="/app/cocuklar">ilk çocuğu ekle</Link>.</div>}
      {office && active.length > 0 && !dues?.length && <div className="note">{monthName(month)} aidatları henüz oluşturulmadı. <Link href="/app/aidat">Aidat sayfasına git</Link></div>}
      <div className="grid2">
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}><h2 style={{ margin: 0 }}>Yoklama · {fdate(t, true)}</h2><Link className="btn" href="/app/yoklama">Yoklama al</Link></div>
          {!open && <p className="muted">Okul bugün kapalı.</p>}
          <ul className="list">
            {classes.map((c) => {
              const n = active.filter((k) => k.class_id === c.id), done = n.filter((k) => A.has(k.child_id)).length;
              return (
                <li key={c.id}><span><Link href={`/app/yoklama?s=${c.id}`}><b>{c.name}</b></Link> <span className="muted">· {n.length} çocuk{c.teacher ? ` · ${c.teacher}` : ""}</span></span>
                  {!n.length ? <span className="tag">boş</span> : done === n.length ? <span className="tag g">{n.filter((k) => A.get(k.child_id)?.status === "geldi").length} geldi</span> : open ? <span className="tag w">{done ? `${n.length - done} eksik` : "alınmadı"}</span> : null}</li>
              );
            })}
            {!classes.length && <li className="muted">Henüz sınıf yok</li>}
          </ul>
          {absent.length > 0 && <>
            <h3 style={{ margin: "16px 0 4px" }}>Bugün gelmeyenler</h3>
            <ul className="list">{absent.map((k) => <li key={k.child_id}><Link href={`/app/cocuklar/${k.child_id}`}>{k.name}</Link><WaButton phone={k.guardian_phone} text={msg.absent(school.name, k.guardian_name, k.name)} label="Veliye sor" /></li>)}</ul>
          </>}
        </div>
        {office && leads.length > 0 && (
          <div className="box">
            <h2>Yeni ön kayıtlar · ara ve kaydı tamamla</h2>
            <ul className="list">
              {leads.slice(0, 12).map((k) => (
                <li key={k.child_id}><span><Link href={`/app/cocuklar/${k.child_id}`}>{k.name}</Link> <span className="muted">· {k.guardian_name} · {fdate(localDate(k.created_at))}</span></span>
                  <WaButton phone={k.guardian_phone} text={msg.hello(school.name, k.guardian_name, k.name)} label="Yaz" /></li>
              ))}
            </ul>
          </div>
        )}
        <div className="box">
          <div className="row" style={{ marginBottom: 6 }}><h2 style={{ margin: 0 }}>Son duyurular</h2><Link className="btn ghost" href="/app/duyurular">Yeni duyuru</Link></div>
          <ul className="list">
            {((anns ?? []) as Ann[]).map((a) => <li key={a.id}><Link href={`/app/duyurular/${a.id}`}>{a.title}</Link><span className="muted">{fdate(localDate(a.created_at))}</span></li>)}
            {!anns?.length && <li className="muted">Henüz duyuru yok</li>}
          </ul>
        </div>
        {office && (
          <div className="box">
            <h2>Geciken ödemeler</h2>
            <ul className="list">
              {debts.slice(0, 10).map((d) => (
                <li key={d.child_id}><span><Link href={`/app/cocuklar/${d.child_id}`}>{d.name}</Link> <span className="tag r">{tl(d.overdue)}</span></span>
                  <WaButton phone={d.guardian_phone} text={msg.debt(school.name, d.guardian_name, d.name, Number(d.overdue))} label="Hatırlat" /></li>
              ))}
              {!debts.length && <li className="muted">Geciken ödeme yok</li>}
            </ul>
          </div>
        )}
        {births.length > 0 && (
          <div className="box">
            <h2>Yaklaşan doğum günleri</h2>
            <ul className="list">{births.map(({ k, d }) => <li key={k.child_id}><Link href={`/app/cocuklar/${k.child_id}`}>{k.name}</Link><span>{d === t ? <b>Bugün</b> : fdate(d, true)} <span className="muted">· {Number(d!.slice(0, 4)) - Number(k.birth_date!.slice(0, 4))} yaş</span></span></li>)}</ul>
          </div>
        )}
      </div>
    </>
  );
}
