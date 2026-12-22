"use client";
import { useState } from "react";

export default function LessonForm(props: {
  action: (f: FormData) => void; back: string; date: string; time: string; instructorId: string; studentId: string;
  students: { id: string; label: string }[]; instructors: { id: string; name: string; vehicle_id: string | null }[];
  vehicles: { id: string; label: string }[]; extraPrice: string;
}) {
  const [teacher, setTeacher] = useState(props.instructorId || props.instructors[0]?.id || "");
  const own = props.instructors.find((x) => x.id === teacher)?.vehicle_id ?? "";
  return (
    <form action={props.action}>
      <input type="hidden" name="back" value={props.back} />
      <div className="fields">
        <label>Kursiyer
          <select name="student_id" defaultValue={props.studentId} required>
            <option value="">Seç…</option>
            {props.students.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
        <label>Usta öğretici
          <select name="instructor_id" value={teacher} onChange={(e) => setTeacher(e.target.value)} required>
            {props.instructors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label>Araç
          <select name="vehicle_id" key={teacher} defaultValue={own}>
            <option value="">Araç seçilmedi</option>
            {props.vehicles.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
        <label>Tarih<input type="date" name="date" defaultValue={props.date} required /></label>
        <label>Saat<input type="time" name="time" defaultValue={props.time} min="07:00" max="22:10" required /></label>
        <label>Ders sayısı<select name="count" defaultValue="1"><option value="1">1 ders (50 dk)</option><option value="2">2 ders (arada 10 dk)</option></select></label>
        <label>Tür<select name="kind"><option value="egitim">Kurs dersi</option><option value="ilave">İlave ders ({props.extraPrice})</option></select></label>
      </div>
      <label className="check"><input type="checkbox" name="night" /><span>Gece uygulaması (gün batımından sonra)</span></label>
      <button>Dersi kaydet</button>
    </form>
  );
}
