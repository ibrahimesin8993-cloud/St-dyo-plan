import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** KVKK m.11: müvekkilin tüm verilerini tek dosyada indirir. Gizli dosyalar yalnızca görme yetkisi olana çıkar (RLS). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Giriş gerekli", { status: 401 });
  const { data: c } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!c) return new NextResponse("Bulunamadı", { status: 404 });
  const { data: link } = await supabase.from("office_users").select("role").eq("user_id", user.id).maybeSingle();
  if (!link || link.role === "staff") return new NextResponse("Bu dosyayı büro sahibi ya da avukat / mali müşavir indirebilir (çalışan gizli dosyaları göremediği için liste eksik olurdu)", { status: 403 });
  const r = await Promise.all([
    supabase.from("client_duties").select("duty_types(name)").eq("client_id", id),
    supabase.from("filings").select("name,period,due_on,status,amount,pay_on,filed_at,told_at,note").eq("client_id", id).order("due_on"),
    supabase.from("doc_items").select("period,name,sent_at,got_at").eq("client_id", id).order("period"),
    supabase.from("matters").select("kind,title,court,file_no,opponent,stage,restricted,opened_on,hearings(kind,starts_at,place,status,result),matter_notes(body,created_at)").eq("client_id", id).order("opened_on"),
    supabase.from("tasks").select("kind,title,due_on,basis,done_at").eq("client_id", id).order("due_on"),
    supabase.from("meetings").select("name,phone,topic,starts_at,minutes,status,note,consent_at").eq("client_id", id).order("starts_at"),
    supabase.from("charges").select("kind,title,period,amount,vat_rate,withhold_rate,total,due_on,receipt_no").eq("client_id", id).order("due_on"),
    supabase.from("payments").select("kind,amount,method,date,note").eq("client_id", id).order("date"),
  ]);
  if (r.some((x) => x.error)) return new NextResponse("Veriler okunamadı, tekrar deneyin", { status: 500 });
  const [duties, filings, docs, matters, tasks, meetings, charges, payments] = r.map((x) => x.data as unknown[]);
  const body = {
    olusturulma: new Date().toISOString(),
    muvekkil: { tur: c.kind, ad: c.name, yetkili: c.contact, telefon: c.phone, eposta: c.email, vergi_no: c.tax_no, vergi_dairesi: c.tax_office, baslangic: c.since, aylik_ucret: c.monthly_fee, stopaj: c.withhold, evrak_listesi: c.doc_list, not: c.note, iletisim_izni: c.consent_at, kayit: c.created_at },
    verdigi_beyannameler: (duties as { duty_types: { name: string } | null }[]).map((d) => d.duty_types?.name),
    beyannameler: filings, evrak: docs, dosyalar: matters, sureler_ve_isler: tasks, gorusmeler: meetings, ucretler: charges, odemeler: payments,
  };
  return new NextResponse(JSON.stringify(body, null, 2), { headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="muvekkil-${id.slice(0, 8)}.json"`, "cache-control": "no-store" } });
}
