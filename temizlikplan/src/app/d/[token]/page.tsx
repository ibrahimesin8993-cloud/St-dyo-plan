import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID, amount, fdate, hour, localDate, span, tl } from "@/lib/util";

export const metadata: Metadata = { title: "Temizlik randevunuz", robots: { index: false }, referrer: "no-referrer" };

type Pub = {
  firm: string; phone: string | null; slug: string | null; title: string; qty: number; unit: string | null; starts_at: string; minutes: number; status: string; source: string; team: string | null; price: number; extra: number; extra_note: string | null;
  paid: number; payment_note: string | null; cancel_hours: number; started_at: string | null; finished_at: string | null; rating: number | null; can_cancel: boolean; can_rate: boolean; checklist: { t: string; ok: boolean }[] | null;
};

async function cancel(f: FormData) {
  "use server";
  const token = String(f.get("token") ?? "");
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_job", { p_token: token });
  const hata = error ? "Bir sorun oluştu, tekrar deneyin." : data === "gec" ? "İptal süresi geçti, lütfen firmayı arayın." : data !== "ok" ? "Bu randevu artık değiştirilemiyor." : "";
  redirect(`/d/${token}${hata ? `?hata=${encodeURIComponent(hata)}` : ""}`);
}
async function rate(f: FormData) {
  "use server";
  const token = String(f.get("token") ?? "");
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rate_job", { p_token: token, p_rating: Number(f.get("rating")) || 0, p_note: String(f.get("note") ?? "") });
  redirect(`/d/${token}${error || data !== "ok" ? `?hata=${encodeURIComponent(data === "eksik" ? "Önce yıldız seçin." : "Puanınız kaydedilemedi, tekrar deneyin.")}` : "?puan=1"}`);
}

const TITLE: Record<string, string> = { talep: "Talebinizi aldık", planli: "Randevunuz hazır", basladi: "Ekip çalışıyor", bitti: "Temizlik tamamlandı", iptal: "Randevu iptal edildi" };

export default async function MusteriSayfasi({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ yeni?: string; hata?: string; puan?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_job", { p_token: token });
  if (!data) notFound();
  const j = data as Pub, open = j.status === "talep" || j.status === "planli", sum = Number(j.price) + Number(j.extra), left = Math.max(0, sum - Number(j.paid));
  return (
    <div className="auth" style={{ maxWidth: 560 }}>
      <p className="muted" style={{ margin: 0 }}>{j.firm}</p>
      <h1 style={{ fontSize: 32 }}>{TITLE[j.status]}</h1>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      {sp.puan && <p className="note" role="status">Teşekkür ederiz, puanınız firmaya iletildi.</p>}
      <p style={{ fontSize: 20, margin: "14px 0 4px", textDecoration: j.status === "iptal" ? "line-through" : undefined }}><b>{fdate(localDate(j.starts_at), true)}, {span(j.starts_at, j.minutes)}</b></p>
      <p style={{ margin: 0 }}>{[j.title, amount(j.qty, j.unit), j.team].filter(Boolean).join(" · ")}</p>
      {j.status === "talep" && <p className="note" style={{ marginTop: 14 }}>Firma onaylayınca randevunuz kesinleşir. Sizi arayabilir ya da WhatsApp&apos;tan yazabilirler; bu saat sizin için tutuluyor.</p>}
      {j.status === "basladi" && j.started_at && <p className="muted">{hour(j.started_at)} itibarıyla başladı.</p>}
      {j.status !== "iptal" && (
        <ul className="list" style={{ marginTop: 10 }}>
          <li><span>{j.title}</span><b>{tl(j.price)}</b></li>
          {Number(j.extra) > 0 && <li><span>Ek iş{j.extra_note && `: ${j.extra_note}`}</span><b>{tl(j.extra)}</b></li>}
          {Number(j.paid) > 0 && <li><span>Ödenen</span><b>{tl(j.paid)}</b></li>}
          <li><span>{left > 0 ? (j.status === "bitti" ? "Ödenecek" : "İş bitince ödenecek") : "Ödeme tamam"}</span><b>{tl(left)}</b></li>
        </ul>
      )}
      {j.status !== "iptal" && j.status !== "talep" && left > 0 && j.payment_note && <p className="note" style={{ whiteSpace: "pre-line", marginTop: 14 }}>{j.payment_note}</p>}
      {j.checklist && (
        <details open style={{ marginTop: 14 }}><summary className="more">Yapılanlar</summary>
          <ul style={{ paddingLeft: 4, margin: 0, listStyle: "none" }}>{j.checklist.map((c, i) => <li key={i} className={c.ok ? "" : "muted"} style={{ padding: "3px 0" }}>{c.ok ? "✓ " : "– "}{c.t}{!c.ok && " (işaretlenmedi)"}</li>)}</ul>
        </details>
      )}
      {j.can_rate && (
        <form action={rate} style={{ marginTop: 20 }}>
          <input type="hidden" name="token" value={token} />
          <h2 style={{ fontSize: 19, marginBottom: 4 }}>Nasıl geçti?</h2>
          <fieldset className="stars" aria-label="Puanınız">{[5, 4, 3, 2, 1].map((n) => <label key={n}><input type="radio" name="rating" value={n} required aria-label={`${n} yıldız`} />★</label>)}</fieldset>
          <label>Eklemek istediğiniz (isteğe bağlı)<input name="note" maxLength={300} /></label>
          <button>Puanı gönder</button>
        </form>
      )}
      {j.rating && !sp.puan && <p className="muted">Verdiğiniz puan: {j.rating} / 5</p>}
      <p style={{ marginTop: 22 }}>{j.phone && <a className="btn ghost" href={`tel:${j.phone.replace(/[^\d+]/g, "")}`}>Firmayı ara: {j.phone}</a>} {j.slug && !open && j.status !== "basladi" && <Link href={`/r/${j.slug}`}>Yeni randevu al</Link>}</p>
      {open && (j.can_cancel ? (
        <details style={{ marginTop: 10 }}><summary className="more">Randevuyu iptal et</summary>
          <p className="muted">Yalnızca bu randevu iptal olur, geri alamazsınız.{j.source === "periyodik" && " Sonraki periyodik temizlikleriniz sürer."}</p>
          <form action={cancel}><input type="hidden" name="token" value={token} /><button className="danger">Evet, iptal et</button></form>
        </details>
      ) : <p className="muted">İşe {j.cancel_hours} saatten az kaldığı için değişikliği telefonla yapın.</p>)}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>{sp.yeni && "Bu sayfayı kaydedin. "}TemizlikPlan ile hazırlandı · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
    </div>
  );
}
