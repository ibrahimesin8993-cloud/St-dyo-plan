import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStudio } from "@/lib/studio";
import { DAYS, fdate, hhmm, isDate, monday } from "@/lib/util";
import { archiveClass, book, cancelBooking } from "../../actions";
import Flash from "../../Flash";

export default async function Ders({ searchParams }: { searchParams: Promise<{ c?: string; d?: string; m?: string }> }) {
  const sp = await searchParams;
  if (!sp.c || !isDate(sp.d)) notFound();
  const date = sp.d;
  const { supabase } = await requireStudio();
  const [{ data: c }, { data: bs }, { data: members }, { data: ms }] = await Promise.all([
    supabase.from("classes").select("*").eq("id", sp.c).maybeSingle(),
    supabase.from("bookings").select("*").eq("class_id", sp.c).eq("date", date).neq("status", "cancel").order("created_at"),
    supabase.from("members").select("id,name").order("name"),
    supabase.from("membership_summary").select("id,member_id,credits,used,start_date,end_date").lte("start_date", date).gte("end_date", date),
  ]);
  if (!c) notFound();
  const name = new Map((members ?? []).map((x) => [x.id, x.name]));
  const left = new Map<string, number>();
  (ms ?? []).forEach((x) => left.set(x.member_id, (left.get(x.member_id) || 0) + Math.max(0, x.credits - x.used)));
  const ok = (bs ?? []).filter((b) => b.status === "ok");
  const wait = (bs ?? []).filter((b) => b.status === "wait");
  const here = `/app/program/ders?c=${c.id}&d=${date}`;
  return (
    <>
      <Flash m={sp.m} />
      <p><Link href={`/app/program?w=${monday(date)}`}>← Ders programı</Link></p>
      <div className="box">
        <h2 style={{ fontSize: 26 }}>{c.title}</h2>
        <p className="muted">{DAYS[c.day]} {fdate(date)} · {hhmm(c.start_time)}{c.coach ? " · " + c.coach : ""}</p>
        <p><b>{ok.length}/{c.cap}</b> kişi{wait.length ? ` · ${wait.length} bekleme listesinde` : ""}</p>
        <ul className="list">
          {ok.map((b) => (
            <li key={b.id}>
              <Link href={`/app/uyeler/${b.member_id}`}>{name.get(b.member_id)}</Link>
              <form action={cancelBooking} className="inline"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="back" value={here} /><button className="danger">İptal</button></form>
            </li>
          ))}
          {wait.map((b, i) => (
            <li key={b.id}>
              <span>{name.get(b.member_id)} <span className="tag w">Bekliyor {i + 1}</span></span>
              <form action={cancelBooking} className="inline"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="back" value={here} /><button className="danger">Çıkar</button></form>
            </li>
          ))}
        </ul>
        <form action={book} className="grid" style={{ marginTop: 16 }}>
          <input type="hidden" name="class_id" value={c.id} />
          <input type="hidden" name="date" value={date} />
          <input type="hidden" name="back" value={here} />
          <label>Üye ekle
            <select name="member_id" required defaultValue="">
              <option value="" disabled>Üye seç</option>
              {(members ?? []).map((x) => (
                <option key={x.id} value={x.id}>{x.name} · {left.get(x.id) ? `${left.get(x.id)} ders kaldı` : "geçerli paket yok"}</option>
              ))}
            </select>
          </label>
          <button>Derse yaz</button>
        </form>
      </div>
      <form action={archiveClass}>
        <input type="hidden" name="id" value={c.id} />
        <button className="danger">Bu dersi haftalık programdan kaldır</button>
      </form>
    </>
  );
}
