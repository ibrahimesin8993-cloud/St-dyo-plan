import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchool } from "@/lib/school";
import { ATT, MEAL, addDays, fdate, hhmm, isDate, nowTime, today } from "@/lib/util";
import { saveDay } from "../../actions";
import Flash from "../../Flash";
import { Tag, WaButton, msg, type Att } from "../../parts";

/** Bir çocuğun tek günü: yemek, uyku, etkinlik notu ve teslim */
export default async function Gun({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string; d?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, school } = await requireSchool();
  const t = today(), d = isDate(sp.d) && sp.d <= t ? sp.d : t;
  const [{ data: c }, { data }, { data: people }] = await Promise.all([
    supabase.from("children").select("id,name,class_id").eq("id", id).maybeSingle(),
    supabase.from("attendance").select("*").eq("child_id", id).eq("date", d).maybeSingle(),
    supabase.from("guardians").select("id,name,relation,phone,can_pickup").eq("child_id", id).order("sort").order("created_at"),
  ]);
  if (!c) notFound();
  const a = data as Att | null;
  const pick = (people ?? []).filter((p) => p.can_pickup);
  // Yetkisi sonradan kaldırılmış olsa da eski kayıttaki isim korunur
  const names = [...new Set([...(a?.picked_up_by ? [a.picked_up_by] : []), ...pick.map((p) => p.name)])];
  const main = people?.[0];
  return (
    <>
      <Flash m={sp.m} />
      <p><Link href={`/app/yoklama?d=${d}${c.class_id ? `&s=${c.class_id}` : ""}`}>← Yoklama</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 26 }}><Link href={`/app/cocuklar/${id}`} style={{ color: "inherit" }}>{c.name}</Link> <span className="muted" style={{ fontSize: 17 }}>· {fdate(d, true)}</span> {a && <Tag map={ATT} value={a.status} />}</h1>
        <div className="btns">
          <Link className="btn ghost" aria-label="Önceki gün" href={`/app/gun/${id}?d=${addDays(d, -1)}`}>←</Link>
          {d < t && <Link className="btn ghost" aria-label="Sonraki gün" href={`/app/gun/${id}?d=${addDays(d, 1)}`}>→</Link>}
          {a?.status === "geldi" && <WaButton phone={main?.phone} text={msg.day(school.name, main?.name ?? null, c.name, a)} label="Gün özetini gönder" />}
        </div>
      </div>
      {a && a.status !== "geldi" && <div className="note">Bu gün &quot;{ATT[a.status][0]}&quot; işaretli. Raporu kaydedersen &quot;Geldi&quot; olarak değişir.</div>}
      <form action={saveDay} key={JSON.stringify(a)}>
        <input type="hidden" name="child_id" value={id} /><input type="hidden" name="date" value={d} />
        <div className="grid2">
          <div className="box">
            <h2>Gün raporu</h2>
            <div className="fields">
              <label>Yemek<select name="meal" defaultValue={a?.meal ?? ""}><option value="">Girilmedi</option>{Object.entries(MEAL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Uyku (dakika)<input type="number" name="nap_min" min={0} max={300} step={5} defaultValue={a?.nap_min ?? ""} placeholder="Uyumadıysa 0" /></label>
            </div>
            <label>Etkinlik ve not<textarea name="note" maxLength={500} defaultValue={a?.note ?? ""} placeholder="Bugün parmak boyası yaptık, bahçede oynadık…" style={{ marginTop: 4 }} /></label>
            <p className="muted">Bu metni veli de görür. Hastalık veya ilaç bilgisi yazma.</p>
          </div>
          <div className="box">
            <h2>Geliş ve teslim</h2>
            <div className="fields">
              <label>Geliş saati<input type="time" name="in_time" defaultValue={hhmm(a?.in_time)} /></label>
              <label>Çıkış saati<input type="time" name="out_time" defaultValue={hhmm(a?.out_time)} /></label>
            </div>
            <label>Teslim alan<select name="picked_up_by" defaultValue={a?.picked_up_by ?? ""}>
              <option value="">Seçilmedi</option>
              {names.map((n) => { const p = pick.find((x) => x.name === n); return <option key={n} value={n}>{n}{p ? ` · ${p.relation}` : ""}</option>; })}
            </select></label>
            <p className="muted">Listede yalnızca teslim alma yetkisi olan kişiler var; başkasına teslim kaydedilemez.{d === t && !a?.out_time ? ` Şu an saat ${nowTime()}.` : ""}</p>
          </div>
        </div>
        <button>Kaydet</button>
      </form>
    </>
  );
}
