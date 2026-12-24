import Link from "next/link";
import { requireSchool, type Klass, type Summary } from "@/lib/school";
import { ATT, addDays, fdate, hhmm, isDate, today, weekday } from "@/lib/util";
import { saveAttendance } from "../actions";
import Flash from "../Flash";
import { WaButton, dayParts, msg, type Att } from "../parts";

export default async function Yoklama({ searchParams }: { searchParams: Promise<{ m?: string; d?: string; s?: string }> }) {
  const sp = await searchParams;
  const { supabase, school, care, myClass } = await requireSchool();
  const t = today(), d = isDate(sp.d) ? sp.d : t;
  const [{ data: cls }, { data: kids }, { data: att }, { data: health }] = await Promise.all([
    supabase.from("classes").select("*").eq("active", true).order("sort").order("name"),
    supabase.from("child_summary").select("child_id,class_id,name,guardian_name,guardian_phone").eq("status", "aktif").order("name"),
    supabase.from("attendance").select("*").eq("date", d),
    care ? supabase.from("child_health").select("child_id,allergies") : Promise.resolve({ data: [] }),
  ]);
  const classes = ((cls ?? []) as Klass[]).filter((c) => !myClass || c.id === myClass);
  const all = (kids ?? []) as Summary[];
  const loose = all.some((k) => !classes.some((c) => c.id === k.class_id));
  const sel = sp.s === "yok" && loose ? "yok" : (classes.find((c) => c.id === sp.s) ?? classes[0])?.id ?? "yok";
  const list = all.filter((k) => (sel === "yok" ? !classes.some((c) => c.id === k.class_id) : k.class_id === sel));
  const A = new Map(((att ?? []) as Att[]).map((a) => [a.child_id, a]));
  const allergy = new Map((health ?? []).filter((h) => h.allergies).map((h) => [h.child_id, h.allergies as string]));
  const count = (k: string) => list.filter((c) => A.get(c.child_id)?.status === k).length;
  const url = (dd: string, s = sel) => `/app/yoklama?d=${dd}&s=${s}`;
  const here = url(d);
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>{d === t ? "Bugün · " : ""}{fdate(d, true)}</h1>
        <div className="btns">
          <Link className="btn ghost" aria-label="Önceki gün" href={url(addDays(d, -1))}>←</Link>
          <Link className="btn ghost" href={url(t)}>Bugün</Link>
          <Link className="btn ghost" aria-label="Sonraki gün" href={url(addDays(d, 1))}>→</Link>
        </div>
      </div>
      {!school.work_days.includes(weekday(d)) && <div className="note warn">Okul ayarlarına göre bu gün kapalı.</div>}
      {d > t && <div className="note">İleri tarih: yalnızca önceden haber verilen izinleri işaretleyebilirsin.</div>}
      <div className="chips">
        {classes.map((c) => {
          const n = all.filter((k) => k.class_id === c.id);
          return <Link key={c.id} href={url(d, c.id)} className={c.id === sel ? "on" : ""} aria-current={c.id === sel || undefined}>{c.name} · {n.filter((k) => A.has(k.child_id)).length}/{n.length}</Link>;
        })}
        {loose && <Link href={url(d, "yok")} className={sel === "yok" ? "on" : ""}>Sınıfı yok</Link>}
      </div>
      <div className="box">
        <div className="row" style={{ marginBottom: 4 }}>
          <h2 style={{ margin: 0 }}>{classes.find((c) => c.id === sel)?.name ?? "Sınıfı seçilmemiş çocuklar"}</h2>
          <span className="muted">{count("geldi")} geldi · {count("gelmedi")} gelmedi · {count("izinli")} izinli · {list.filter((c) => !A.has(c.child_id)).length} işaretsiz</span>
        </div>
        {list.length ? (
          <form action={saveAttendance}>
            <input type="hidden" name="date" value={d} /><input type="hidden" name="back" value={here} />
            <ul className="roll">
              {list.map((c) => {
                const a = A.get(c.child_id);
                return (
                  <li key={c.child_id + (a ? a.status + a.in_time : "") + d}>
                    <span className="who">
                      <input type="hidden" name="ids" value={c.child_id} />
                      <Link href={`/app/cocuklar/${c.child_id}`}><b>{c.name}</b></Link>
                      {allergy.has(c.child_id) && <> <span className="tag w" title={allergy.get(c.child_id)}>Alerji: {allergy.get(c.child_id)!.slice(0, 40)}</span></>}
                      {a?.status === "geldi" && dayParts(a).length > 1 && <span className="muted" style={{ display: "block" }}>{dayParts(a).slice(1).join(" · ")}</span>}
                    </span>
                    <span className="seg" role="radiogroup" aria-label={`${c.name} yoklama`}>
                      {Object.entries(ATT).map(([k, [v]]) => (
                        <label key={k}><input type="radio" name={`st_${c.child_id}`} value={k} disabled={k === "geldi" && d > t}
                          defaultChecked={a ? a.status === k : k === "geldi" && d === t} /><span>{v}</span></label>
                      ))}
                    </span>
                    <input type="time" name={`in_${c.child_id}`} defaultValue={hhmm(a?.in_time)} aria-label={`${c.name} geliş saati`} disabled={d > t} />
                    <span className="btns">
                      {a?.status === "geldi" && <Link className="btn ghost" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={`/app/gun/${c.child_id}?d=${d}`}>{a.out_time ? "Gün raporu" : "Rapor / teslim"}</Link>}
                      {a?.status === "gelmedi" && d === t && <WaButton phone={c.guardian_phone} text={msg.absent(school.name, c.guardian_name, c.name)} label="Veliye sor" />}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="btns" style={{ marginTop: 14, alignItems: "center" }}>
              <button>Yoklamayı kaydet</button>
              <span className="muted">{d === t ? "Yeni yoklamada herkes \"Geldi\" seçili gelir, yalnızca gelmeyenleri değiştir. Saat boşsa şu an yazılır." : "Saat boş bırakılabilir."}</span>
            </div>
          </form>
        ) : <p className="muted">Bu sınıfta aktif çocuk yok. <Link href="/app/cocuklar">Çocuk ekle</Link></p>}
      </div>
    </>
  );
}
