import Link from "next/link";
import { requireStudio } from "@/lib/studio";
import { addDays, daysBetween, fdate, hhmm, monday, tl, today, weekday } from "@/lib/util";
import Flash from "./Flash";

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase } = await requireStudio();
  const t = today();
  const ws = monday(t);
  const [{ data: classes }, { data: weekB }, { data: ms }, { data: pays }, { data: members }] = await Promise.all([
    supabase.from("classes").select("*").eq("active", true).order("start_time"),
    supabase.from("bookings").select("class_id,date").eq("status", "ok").gte("date", ws).lte("date", addDays(ws, 6)),
    supabase.from("membership_summary").select("*"),
    supabase.from("payments").select("amount").gte("date", t.slice(0, 8) + "01"),
    supabase.from("members").select("id,name"),
  ]);
  const name = new Map((members ?? []).map((x) => [x.id, x.name]));
  const cls = classes ?? [];
  const wb = weekB ?? [];
  const todays = cls.filter((c) => c.day === weekday(t));
  const countOn = (cid: string, d: string) => wb.filter((b) => b.class_id === cid && b.date === d).length;
  const cap = cls.reduce((a, c) => a + c.cap, 0);
  const fill = wb.length;
  const all = ms ?? [];
  const current = all.filter((x) => x.start_date <= t && x.end_date >= t);
  const active = new Set(current.filter((x) => x.used < x.credits).map((x) => x.member_id));
  const warn = current
    .map((x) => ({ x, left: x.credits - x.used, days: daysBetween(t, x.end_date) }))
    .filter((w) => w.left <= 1 || w.days <= 5)
    .sort((a, b) => a.left - b.left);
  const debtBy = new Map<string, number>();
  all.forEach((x) => {
    const d = Number(x.price) - Number(x.paid);
    if (d > 0) debtBy.set(x.member_id, (debtBy.get(x.member_id) || 0) + d);
  });
  const debts = [...debtBy.entries()].sort((a, b) => b[1] - a[1]);
  const income = (pays ?? []).reduce((a, p) => a + Number(p.amount), 0);

  return (
    <>
      <Flash m={m} />
      <div className="kpis">
        <div className="kpi"><span>Aktif üye</span><b>{active.size}</b></div>
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(income)}</b></div>
        <div className="kpi"><span>Bu hafta doluluk</span><b>{cap ? Math.round((fill / cap) * 100) : 0}%</b></div>
        <div className="kpi"><span>Toplam alacak</span><b>{tl(debts.reduce((a, d) => a + d[1], 0))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Bugünkü dersler · {fdate(t)}</h2>
          {todays.length ? (
            <ul className="list">
              {todays.map((c) => (
                <li key={c.id}>
                  <span><b>{hhmm(c.start_time)}</b> {c.title} <span className="muted">{c.coach ? "· " + c.coach : ""}</span></span>
                  <Link href={`/app/program/ders?c=${c.id}&d=${t}`}>{countOn(c.id, t)}/{c.cap} kişi</Link>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Bugün ders yok.</p>}
        </div>
        <div className="box">
          <h2>Paketi bitmek üzere</h2>
          {warn.length ? (
            <ul className="list">
              {warn.map((w) => (
                <li key={w.x.id}>
                  <Link href={`/app/uyeler/${w.x.member_id}`}>{name.get(w.x.member_id)}</Link>
                  <span className="tag w">{w.left} ders · {w.days} gün</span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Her şey yolunda.</p>}
        </div>
        <div className="box">
          <h2>Ödeme bekleyenler</h2>
          {debts.length ? (
            <ul className="list">
              {debts.map(([id, d]) => (
                <li key={id}><Link href={`/app/uyeler/${id}`}>{name.get(id)}</Link><span className="tag r">{tl(d)}</span></li>
              ))}
            </ul>
          ) : <p className="muted">Bekleyen ödeme yok.</p>}
        </div>
      </div>
    </>
  );
}
