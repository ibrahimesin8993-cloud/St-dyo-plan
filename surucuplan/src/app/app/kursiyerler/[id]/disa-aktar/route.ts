import { NextResponse } from "next/server";
import { requireSchool } from "@/lib/school";

/** KVKK m.11: kursiyerin tüm verilerini tek dosyada indirir (yalnızca büro) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, office } = await requireSchool();
  if (!office) return new NextResponse("Yetki yok", { status: 403 });
  const { data: s } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  if (!s) return new NextResponse("Bulunamadı", { status: 404 });
  const [docs, lessons, exams, inst, pays, teachers, cars] = await Promise.all([
    supabase.from("documents").select("kind,received_on").eq("student_id", id),
    supabase.from("lessons").select("instructor_id,vehicle_id,starts_at,ends_at,kind,night,price,status,note").eq("student_id", id).order("starts_at"),
    supabase.from("exams").select("kind,date,time,place,result").eq("student_id", id).order("date"),
    supabase.from("installments").select("due_date,amount,note").eq("student_id", id).order("due_date"),
    supabase.from("payments").select("amount,method,date").eq("student_id", id).order("date"),
    supabase.from("instructors").select("id,name"),
    supabase.from("vehicles").select("id,plate"),
  ]);
  const failed = [docs, lessons, exams, inst, pays, teachers, cars].some((r) => r.error);
  if (failed) return new NextResponse("Veriler okunamadı, tekrar dene", { status: 500 });
  const tn = new Map((teachers.data ?? []).map((x) => [x.id, x.name]));
  const vn = new Map((cars.data ?? []).map((x) => [x.id, x.plate]));
  const body = {
    olusturulma: new Date().toISOString(),
    kursiyer: {
      ad: s.name, telefon: s.phone, eposta: s.email, dogum_tarihi: s.birth_date, veli: s.guardian_name, veli_telefon: s.guardian_phone,
      sinif: s.license, donem: s.term, durum: s.status, zorunlu_direksiyon_dersi: s.drive_hours, not: s.note,
      iletisim_izni: s.consent_at, kaynak: s.source, kayit: s.created_at,
    },
    teslim_alinan_evrak: docs.data,
    direksiyon_dersleri: (lessons.data ?? []).map(({ instructor_id, vehicle_id, ...l }) => ({ usta_ogretici: tn.get(instructor_id), arac: vn.get(vehicle_id), ...l })),
    sinavlar: exams.data,
    taksitler: inst.data,
    odemeler: pays.data,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="kursiyer-${id.slice(0, 8)}.json"`,
      "cache-control": "no-store",
    },
  });
}
