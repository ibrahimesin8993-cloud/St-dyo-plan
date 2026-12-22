import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requireSchool, type Summary } from "@/lib/school";
import { EXAM, EXAM_RIGHTS, LESSON, SHORT_DAYS, STUDENT, addMonths, docsFor, fdate, hourLabel, isMinor, localDate, localTime, spread, tl, today } from "@/lib/util";
import {
  addExams, addInstallment, addPayment, createPlan, deleteExam, deleteInstallment, deletePayment, deleteStudent, planLessons, renewLink, saveDocs, setStudentStatus, updateStudent,
} from "../../actions";
import Flash from "../../Flash";
import { ExamLine, Tag, WaButton, msg, type Exam, type Lesson } from "../../parts";

export default async function Kursiyer({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, school, office, owner } = await requireSchool();
  const t = today();
  const [{ data: s }, { data: sum }, { data: lessons }, { data: exams }, { data: instructors }, { data: vehicles }, { data: docs }, { data: inst }, { data: pays }, { data: link }] = await Promise.all([
    supabase.from("students").select("*").eq("id", id).maybeSingle(),
    supabase.from("student_summary").select("*").eq("student_id", id).maybeSingle(),
    supabase.from("lessons").select("*").eq("student_id", id).order("starts_at"),
    supabase.from("exams").select("*").eq("student_id", id).order("date"),
    supabase.from("instructors").select("id,name,vehicle_id,active").order("sort").order("name"),
    supabase.from("vehicles").select("id,plate,gearbox,active").order("plate"),
    supabase.from("documents").select("kind,received_on").eq("student_id", id),
    supabase.from("installments").select("id,due_date,amount,note").eq("student_id", id).order("due_date").order("created_at"),
    supabase.from("payments").select("*").eq("student_id", id).order("date", { ascending: false }),
    supabase.from("student_links").select("token").eq("student_id", id).maybeSingle(),
  ]);
  if (!s) notFound();
  const { data: pack } = s.package_id ? await supabase.from("packages").select("name,price").eq("id", s.package_id).maybeSingle() : { data: null };
  const x = sum as Summary | null;
  const here = `/app/kursiyerler/${id}`;
  const L = (lessons ?? []) as Lesson[];
  const E = (exams ?? []) as Exam[];
  const tn = new Map((instructors ?? []).map((i) => [i.id, i.name as string]));
  const vn = new Map((vehicles ?? []).map((v) => [v.id, v.plate as string]));
  const teachers = (instructors ?? []).filter((i) => i.active);
  const minor = isMinor(s);
  const got = new Map((docs ?? []).map((d) => [d.kind, d.received_on as string]));
  const done = x?.done ?? 0;
  const plannedCourse = L.filter((l) => l.status === "planli" && l.kind === "egitim").length;
  const remaining = Math.max(0, s.drive_hours - done - plannedCourse);
  const overdue = Number(x?.overdue ?? 0), left = Number(x?.total ?? 0) - Number(x?.paid ?? 0);
  const extras = L.filter((l) => l.kind === "ilave" && l.status === "geldi").map((l) => ({ id: "l" + l.id, due_date: localDate(l.starts_at), amount: Number(l.price), note: "İlave ders" }));
  const plan = spread([...(inst ?? []), ...extras].sort((a, b) => a.due_date.localeCompare(b.due_date)), Number(x?.paid ?? 0));
  const h = await headers();
  const site = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const url = link ? `${site}/d/${link.token}` : "";
  const warn: string[] = [];
  if (!x?.theory_passed && L.some((l) => l.status === "planli" || l.status === "geldi")) warn.push("Teorik sınavı geçti kaydı yok ama direksiyon dersi var. Direksiyon eğitimi teorik sınavdan sonra başlar.");
  (["teorik", "direksiyon"] as const).forEach((k) => {
    const used = k === "teorik" ? x?.theory_used ?? 0 : x?.drive_used ?? 0;
    const passed = k === "teorik" ? x?.theory_passed : x?.drive_passed;
    if (!passed && used >= EXAM_RIGHTS) warn.push(`${EXAM[k]} için ${used} hak kullanıldı. Yeni hak / yeniden kayıt koşullarını yönetmelikten kontrol et.`);
    else if (!passed && used === EXAM_RIGHTS - 1) warn.push(`${EXAM[k]} için son hak.`);
  });

  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/kursiyerler">← Kursiyerler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{s.name} <span className="muted" style={{ fontSize: 18 }}>· {s.license} sınıfı{s.term ? ` · ${s.term}` : ""}{minor ? " · 18 yaş altı" : ""}</span> <Tag map={STUDENT} value={s.status} /></h1>
        <div className="btns">
          {s.status === "aktif" && <Link className="btn" href={`/app/takvim?k=${id}`}>+ Direksiyon dersi</Link>}
          <WaButton phone={s.phone} text={`Merhaba ${s.name.split(" ")[0]}, `} label="WhatsApp yaz" />
        </div>
      </div>
      {office && s.status === "aday" && (
        <div className="note row" style={{ marginBottom: 16 }}>
          <span>Bu kişi ön kayıt yaptırdı{pack ? ` (${pack.name})` : ""}. Görüşüp kaydı kesinleştir.</span>
          <span className="btns">
            <form action={setStudentStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="aktif" /><button>Kaydı kesinleştir</button></form>
            <form action={setStudentStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="ayrildi" /><button className="danger">Vazgeçti</button></form>
          </span>
        </div>
      )}
      {warn.map((w) => <div key={w} className="note warn">{w}</div>)}
      <div className="kpis">
        <div className="kpi">
          <span>Direksiyon dersi</span><b>{done} / {s.drive_hours}</b>
          <div className="prog"><i style={{ width: `${s.drive_hours ? Math.min(100, (done / s.drive_hours) * 100) : 100}%` }} /></div>
          <span>{x?.planned ?? 0} planlı · {x?.night ?? 0} gece{x?.extra_done ? ` · ${x.extra_done} ilave` : ""}</span>
        </div>
        <div className="kpi"><span>Teorik sınav</span><b>{x?.theory_passed ? "Geçti" : `${x?.theory_used ?? 0} / ${EXAM_RIGHTS} hak`}</b></div>
        <div className="kpi"><span>Direksiyon sınavı</span><b>{x?.drive_passed ? "Geçti" : `${x?.drive_used ?? 0} / ${EXAM_RIGHTS} hak`}</b></div>
        {office && <div className="kpi"><span>{left >= 0 ? "Kalan ödeme" : "Fazla ödeme"}</span><b>{tl(Math.abs(left))}</b>{overdue > 0 && <span style={{ color: "var(--bad)" }}>{tl(overdue)} gecikti</span>}</div>}
      </div>
      <div className="grid2">
        {office && (
          <div className="box">
            <h2>Kursiyer dosyası · evrak</h2>
            <form action={saveDocs}>
              <input type="hidden" name="student_id" value={id} />
              <div className="docs">
                {docsFor(minor).map(([k, v]) => (
                  <label key={k} className="check"><input type="checkbox" name="docs" value={k} defaultChecked={got.has(k)} /><span>{v}{got.has(k) && <span className="muted"> · {fdate(got.get(k))}</span>}</span></label>
                ))}
              </div>
              <button className="ghost">Evrakı kaydet</button>
            </form>
            <p className="muted">Yalnızca belgenin teslim alındığı kaydedilir. Rapor sonucu, sağlık veya sabıka bilgisi girilmez.</p>
          </div>
        )}
        <div className="box">
          <h2>Sınavlar</h2>
          <ul className="list">
            {E.map((e) => (
              <ExamLine key={e.id} e={e} back={here} buttons={office}>
                {e.result === "bekliyor" && e.date >= t && <WaButton phone={s.phone} text={msg.exam(school.name, s.name, e)} label="Hatırlat" />}
                {office && <form action={deleteExam} className="inline"><input type="hidden" name="id" value={e.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>}
              </ExamLine>
            ))}
            {!E.length && <li className="muted">Henüz sınav kaydı yok</li>}
          </ul>
          {office && !x?.drive_passed && (
            <form action={addExams} className="grid" style={{ marginTop: 12 }}>
              <input type="hidden" name="students" value={id} />
              <input type="hidden" name="back" value={here} />
              <label>Sınav<select name="kind" key={String(x?.theory_passed)} defaultValue={x?.theory_passed ? "direksiyon" : "teorik"}>{Object.entries(EXAM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Tarih<input type="date" name="date" required /></label>
              <label>Saat<input type="time" name="time" /></label>
              <label>Yer<input name="place" placeholder="Sınav merkezi" /></label>
              <button className="ghost">Sınav ekle</button>
            </form>
          )}
        </div>
        <div className="box">
          <h2>Direksiyon dersleri</h2>
          <ul className="list" style={{ maxHeight: 340, overflowY: "auto" }}>
            {L.map((l) => (
              <li key={l.id}>
                <span><Link href={`/app/ders/${l.id}`}>{fdate(localDate(l.starts_at), true)} {localTime(l.starts_at)}</Link> <span className="muted">· {tn.get(l.instructor_id)}{l.vehicle_id ? ` · ${vn.get(l.vehicle_id)}` : ""}{l.kind === "ilave" ? " · ilave" : ""}{l.night ? " · gece" : ""}{l.note ? ` · ${l.note}` : ""}</span></span>
                <Tag map={LESSON} value={l.status} />
              </li>
            ))}
            {!L.length && <li className="muted">Henüz ders yok</li>}
          </ul>
          {s.status === "aktif" && teachers.length > 0 && (
            <details style={{ marginTop: 12 }} open={!L.length}>
              <summary className="link" style={{ cursor: "pointer" }}>Toplu ders planla</summary>
              <form action={planLessons} style={{ marginTop: 8 }}>
                <input type="hidden" name="student_id" value={id} />
                <div className="fields">
                  <label>Usta öğretici<select name="instructor_id">{teachers.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
                  <label>Araç<select name="vehicle_id" defaultValue={teachers[0].vehicle_id ?? ""}><option value="">Araç seçilmedi</option>{(vehicles ?? []).filter((v) => v.active).map((v) => <option key={v.id} value={v.id}>{v.plate} · {v.gearbox}</option>)}</select></label>
                  <label>Toplam ders<input type="number" name="count" min={1} max={40} key={remaining} defaultValue={remaining || 1} required /></label>
                  <label>Günde<select name="per_day" defaultValue="2"><option value="1">1 ders</option><option value="2">2 ders</option></select></label>
                  <label>Saat<input type="time" name="time" defaultValue={hourLabel(school.open_from)} min="07:00" max="22:10" required /></label>
                  <label>Başlangıç<input type="date" name="from" defaultValue={t} /></label>
                </div>
                <div className="chips">{SHORT_DAYS.map((d, i) => <label key={d} className="check" style={{ margin: 0 }}><input type="checkbox" name="days" value={i} /><span>{d}</span></label>)}</div>
                <label className="check"><input type="checkbox" name="night" /><span>Gece uygulaması</span></label>
                <button className="ghost">Dersleri yerleştir</button>
              </form>
            </details>
          )}
        </div>
        {office && (
          <>
            <div className="box">
              <h2>Taksitler</h2>
              <ul className="list">
                {plan.map((r) => (
                  <li key={r.id}>
                    <span>{fdate(r.due_date)} · {r.note ?? "Taksit"}</span>
                    <span><b>{tl(r.amount)}</b> <span className={`tag ${r.state[1]}`}>{r.state[0]}</span>
                      {!r.id.startsWith("l") && <form action={deleteInstallment} className="inline"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>}
                    </span>
                  </li>
                ))}
                {!plan.length && <li className="muted">Taksit planı yok</li>}
              </ul>
              {!inst?.length ? (
                <form action={createPlan} className="grid" style={{ marginTop: 12 }}>
                  <input type="hidden" name="student_id" value={id} />
                  <label>Toplam ücret (₺)<input type="number" name="total" min={1} step="0.01" required defaultValue={pack ? Number(pack.price) || undefined : undefined} /></label>
                  <label>Peşinat (₺)<input type="number" name="down" min={0} step="0.01" defaultValue={0} /></label>
                  <label>Taksit sayısı<input type="number" name="count" min={0} max={24} defaultValue={4} /></label>
                  <label>İlk taksit<input type="date" name="first" defaultValue={addMonths(t, 1)} /></label>
                  <button>Taksit planı oluştur</button>
                </form>
              ) : (
                <details style={{ marginTop: 12 }}>
                  <summary className="link" style={{ cursor: "pointer" }}>+ Ek borç ekle</summary>
                  <form action={addInstallment} className="grid" style={{ marginTop: 8 }}>
                    <input type="hidden" name="student_id" value={id} />
                    <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required /></label>
                    <label>Vade<input type="date" name="due_date" required defaultValue={t} /></label>
                    <label>Açıklama<input name="note" placeholder="Ör. sınav tekrar ücreti" /></label>
                    <button className="ghost">Ekle</button>
                  </form>
                </details>
              )}
            </div>
            <div className="box">
              <h2>Ödemeler</h2>
              <form action={addPayment} className="grid">
                <input type="hidden" name="student_id" value={id} />
                <input type="hidden" name="back" value={here} />
                <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required key={overdue} defaultValue={overdue > 0 ? overdue : undefined} /></label>
                <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
                <label>Tarih<input type="date" name="date" defaultValue={t} /></label>
                <button>Ödeme al</button>
              </form>
              {overdue > 0 && <p><WaButton phone={s.phone} text={msg.debt(school.name, s.name, overdue)} label="Gecikeni hatırlat" /></p>}
              <ul className="list" style={{ marginTop: 10 }}>
                {(pays ?? []).map((p) => (
                  <li key={p.id}>
                    <span>{fdate(p.date)} · {p.method}</span>
                    <span><b>{tl(p.amount)}</b>
                      <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="box">
              <h2>Kursiyerin bilgi sayfası</h2>
              <p className="muted">Kursiyer bu bağlantıdan derslerini, sınavlarını, eksik evrakını ve taksitlerini görür. Şifre istemez; yalnızca kendisine gönder.</p>
              {url && <div className="btns" style={{ alignItems: "center" }}>
                <WaButton phone={s.phone} text={msg.link(school.name, s.name, url)} label="WhatsApp ile gönder" />
                <a className="btn ghost" href={url} target="_blank" rel="noopener noreferrer">Aç</a>
                <form action={renewLink} className="inline"><input type="hidden" name="student_id" value={id} /><button className="link">Bağlantıyı yenile</button></form>
              </div>}
            </div>
            <div className="box">
              <h2>Bilgiler</h2>
              <form action={updateStudent}>
                <input type="hidden" name="id" value={id} />
                <div className="fields">
                  <label>Ad soyad<input name="name" defaultValue={s.name} required /></label>
                  <label>Telefon<input name="phone" type="tel" defaultValue={s.phone ?? ""} /></label>
                  <label>E-posta<input name="email" type="email" defaultValue={s.email ?? ""} /></label>
                  <label>Doğum tarihi<input name="birth_date" type="date" defaultValue={s.birth_date ?? ""} /></label>
                  <label>Veli adı<input name="guardian_name" defaultValue={s.guardian_name ?? ""} /></label>
                  <label>Veli telefonu<input name="guardian_phone" type="tel" defaultValue={s.guardian_phone ?? ""} /></label>
                  <label>Belge sınıfı<input name="license" maxLength={10} defaultValue={s.license} required /></label>
                  <label>Zorunlu direksiyon dersi<input name="drive_hours" type="number" min={0} max={60} defaultValue={s.drive_hours} required /></label>
                  <label>Dönem<input name="term" maxLength={40} defaultValue={s.term ?? ""} /></label>
                </div>
                <label>İdari not<input name="note" maxLength={500} defaultValue={s.note ?? ""} placeholder="Sağlık veya sabıka bilgisi yazmayın" /></label>
                <label className="check"><input type="checkbox" name="consent" defaultChecked={!!s.consent_at} /><span>Aydınlatıldı, WhatsApp bilgilendirme izni var</span></label>
                <button className="ghost">Kaydet</button>
              </form>
              <p className="muted" style={{ marginTop: 12 }}>
                İzin kaydı: {s.consent_at ? new Date(s.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "yok"}
                {s.source === "online" && " (online ön kayıt formundan)"}
              </p>
              <div className="btns">
                {(["aktif", "mezun", "ayrildi"] as const).filter((k) => k !== s.status && s.status !== "aday").map((k) => (
                  <form key={k} action={setStudentStatus} className="inline">
                    <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={k} />
                    <button className={k === "ayrildi" ? "danger" : "link"}>{k === "aktif" ? "Aktif yap" : k === "mezun" ? "Mezun yap" : "Kurstan ayrıldı"}</button>
                  </form>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      {office && (
        <div className="box">
          <h2>KVKK işlemleri</h2>
          <p className="muted">Kursiyer isterse verilerini kendisine verebilir (m.11) veya silme talebinde tamamen silebilirsin. Silmeden önce mevzuat gereği saklaman gereken kayıtları kontrol et. Kalıcı silmeyi yalnızca kurs sahibi yapar; deneme süresi dolmuş olsa da çalışır.</p>
          <div className="btns" style={{ alignItems: "end" }}>
            <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
            {owner && (
              <form action={deleteStudent} className="btns" style={{ alignItems: "end" }}>
                <input type="hidden" name="id" value={id} />
                <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
                <button className="danger">Kursiyeri ve tüm kayıtlarını kalıcı sil</button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
