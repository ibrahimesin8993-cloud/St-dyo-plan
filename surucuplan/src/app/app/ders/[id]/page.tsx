import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchool } from "@/lib/school";
import { LESSON, fdate, localDate, localTime, tl } from "@/lib/util";
import { deleteLesson, editLesson } from "../../actions";
import Flash from "../../Flash";
import { LessonButtons, Tag, WaButton, msg, type Lesson } from "../../parts";

export default async function Ders({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, school, office } = await requireSchool();
  const { data } = await supabase.from("lessons").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const l = data as Lesson;
  const [{ data: s }, { data: instructors }, { data: vehicles }, { data: sum }] = await Promise.all([
    supabase.from("students").select("id,name,phone,license,drive_hours").eq("id", l.student_id).single(),
    supabase.from("instructors").select("id,name,active").order("sort").order("name"),
    supabase.from("vehicles").select("id,plate,gearbox,active").order("plate"),
    supabase.from("student_summary").select("done").eq("student_id", l.student_id).maybeSingle(),
  ]);
  const here = `/app/ders/${id}`;
  const d = localDate(l.starts_at);
  const teacher = (instructors ?? []).find((x) => x.id === l.instructor_id);
  const car = (vehicles ?? []).find((x) => x.id === l.vehicle_id);
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?d=${d}`}>← Takvim</Link></p>
      <div className="grid2">
        <div className="box">
          <h2 style={{ fontSize: 24 }}><Link href={`/app/kursiyerler/${l.student_id}`} style={{ color: "inherit" }}>{s?.name}</Link></h2>
          <p style={{ margin: "4px 0 6px" }}>{fdate(d, true)} · {localTime(l.starts_at)}–{localTime(l.ends_at)} <Tag map={LESSON} value={l.status} /></p>
          <p className="muted" style={{ margin: "0 0 12px" }}>
            {teacher?.name}{car ? ` · ${car.plate} (${car.gearbox})` : ""}{l.night ? " · gece uygulaması" : ""}
            {l.kind === "ilave" ? ` · ilave ders ${tl(l.price)}` : ` · tamamlanan ${sum?.done ?? 0} / ${s?.drive_hours ?? 0} ders`}
            {l.note && <><br />Not: {l.note}</>}
          </p>
          <div className="btns" style={{ alignItems: "center" }}>
            <LessonButtons l={l} back={here} />
            <WaButton phone={s?.phone} text={msg.lesson(school.name, s?.name ?? "", l, teacher?.name ?? "", car?.plate)} label="WhatsApp hatırlatma" />
          </div>
        </div>
        <div className="box">
          <h2>Dersi düzenle</h2>
          <form action={editLesson}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="back" value={here} />
            <div className="fields">
              <label>Usta öğretici<select name="instructor_id" defaultValue={l.instructor_id}>{(instructors ?? []).filter((x) => x.active || x.id === l.instructor_id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
              <label>Araç<select name="vehicle_id" defaultValue={l.vehicle_id ?? ""}><option value="">Araç seçilmedi</option>{(vehicles ?? []).filter((x) => x.active || x.id === l.vehicle_id).map((x) => <option key={x.id} value={x.id}>{x.plate} · {x.gearbox}</option>)}</select></label>
              <label>Tarih<input type="date" name="date" defaultValue={d} required /></label>
              <label>Saat<input type="time" name="time" defaultValue={localTime(l.starts_at)} min="07:00" max="22:10" required /></label>
              <label>Tür<select name="kind" defaultValue={l.kind}><option value="egitim">Kurs dersi</option><option value="ilave">İlave ders</option></select></label>
              <label>İlave ders ücreti (₺)<input type="number" name="price" min={0} defaultValue={l.kind === "ilave" ? Number(l.price) : ""} placeholder={String(Number(school.extra_price))} /></label>
            </div>
            <label>Ders notu<input name="note" maxLength={500} defaultValue={l.note ?? ""} placeholder="Ör. park ve geri manevra çalışıldı" /></label>
            <label className="check"><input type="checkbox" name="night" defaultChecked={l.night} /><span>Gece uygulaması</span></label>
            <button className="ghost">Kaydet</button>
          </form>
        </div>
      </div>
      {office && (
        <form action={deleteLesson}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="back" value={`/app/takvim?d=${d}`} />
          <button className="danger">Dersi sil</button>
        </form>
      )}
    </>
  );
}
