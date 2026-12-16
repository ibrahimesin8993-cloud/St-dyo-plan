import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** KVKK m.11: öğrencinin tüm verilerini tek dosyada indirir */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Giriş gerekli", { status: 401 });
  const { data: s } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  if (!s) return new NextResponse("Bulunamadı", { status: 404 });
  const [enrollments, attendance, installments, payments, groups] = await Promise.all([
    supabase.from("enrollments").select("group_id,status,monthly_fee,start_date,created_at").eq("student_id", id).order("created_at"),
    supabase.from("attendance").select("group_id,date,status").eq("student_id", id).order("date"),
    supabase.from("installments").select("due_date,amount,note").eq("student_id", id).order("due_date"),
    supabase.from("payments").select("amount,method,date").eq("student_id", id).order("date"),
    supabase.from("groups").select("id,name"),
  ]);
  const g = new Map((groups.data ?? []).map((x) => [x.id, x.name]));
  const body = {
    olusturulma: new Date().toISOString(),
    ogrenci: {
      ad: s.name, sinif: s.grade, okul: s.school, dogum_tarihi: s.birth_date, telefon: s.phone, eposta: s.email,
      veli_adi: s.parent_name, veli_telefonu: s.parent_phone, veli_onayi: s.consent_at, durum: s.status, kayit: s.created_at,
    },
    grup_kayitlari: (enrollments.data ?? []).map(({ group_id, ...e }) => ({ grup: g.get(group_id), ...e })),
    yoklama: (attendance.data ?? []).map(({ group_id, ...a }) => ({ grup: g.get(group_id), ...a })),
    taksitler: installments.data ?? [],
    odemeler: payments.data ?? [],
  };
  const name = s.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-");
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="ogrenci-${name}.json"`,
      "cache-control": "no-store",
    },
  });
}
