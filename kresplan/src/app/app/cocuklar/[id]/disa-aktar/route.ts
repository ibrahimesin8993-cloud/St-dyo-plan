import { NextResponse } from "next/server";
import { requireSchool } from "@/lib/school";

/** KVKK m.11: çocuğun ve velilerinin tüm verilerini tek dosyada indirir (öğretmen indiremez) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, office, owner } = await requireSchool();
  if (!office) return new NextResponse("Yetki yok", { status: 403 });
  const { data: c } = await supabase.from("children").select("*").eq("id", id).maybeSingle();
  if (!c) return new NextResponse("Bulunamadı", { status: 404 });
  const [cls, people, att, health, fee, dues, pays, reads, anns] = await Promise.all([
    supabase.from("classes").select("id,name"),
    supabase.from("guardians").select("name,relation,phone,email,can_pickup").eq("child_id", id).order("sort"),
    supabase.from("attendance").select("date,status,in_time,out_time,picked_up_by,meal,nap_min,note").eq("child_id", id).order("date"),
    supabase.from("child_health").select("allergies,medication,emergency,consent_at,updated_at").eq("child_id", id).maybeSingle(),
    supabase.from("fee_plans").select("monthly_fee").eq("child_id", id).maybeSingle(),
    supabase.from("dues").select("kind,period,due_date,amount,note").eq("child_id", id).order("due_date"),
    supabase.from("payments").select("amount,method,date").eq("child_id", id).order("date"),
    supabase.from("announcement_reads").select("announcement_id,read_at").eq("child_id", id),
    supabase.from("announcements").select("id,title"),
  ]);
  if ([cls, people, att, health, fee, dues, pays, reads, anns].some((r) => r.error)) return new NextResponse("Veriler okunamadı, tekrar dene", { status: 500 });
  const title = new Map((anns.data ?? []).map((a) => [a.id, a.title]));
  const body = {
    olusturulma: new Date().toISOString(),
    cocuk: {
      ad: c.name, dogum_tarihi: c.birth_date, sinif: (cls.data ?? []).find((k) => k.id === c.class_id)?.name ?? null, baslama: c.start_date, durum: c.status,
      not: c.note, iletisim_izni: c.consent_at, fotograf_izni: c.photo_consent_at, kaynak: c.source, kayit: c.created_at, aylik_ucret: fee.data?.monthly_fee ?? null,
    },
    veliler_ve_teslim_alabilecekler: people.data,
    // Büro personeli sağlık bilgisini göremez; tam dosyayı kurucu/müdür indirmelidir
    saglik_bilgisi: owner ? health.data : "Yalnızca okul sahibi hesabıyla indirilen dosyada yer alır",
    yoklama_ve_gun_raporlari: att.data,
    aidat_ve_ucretler: dues.data,
    odemeler: pays.data,
    okunan_duyurular: (reads.data ?? []).map((r) => ({ duyuru: title.get(r.announcement_id), okundu: r.read_at })),
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="cocuk-${id.slice(0, 8)}.json"`,
      "cache-control": "no-store",
    },
  });
}
