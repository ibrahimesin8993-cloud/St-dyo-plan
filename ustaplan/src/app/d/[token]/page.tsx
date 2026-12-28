import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID, VATS, amount, fdate, hour, localDate, months, span, tl, ydate } from "@/lib/util";

export const metadata: Metadata = { title: "Servis randevunuz", robots: { index: false }, referrer: "no-referrer" };

type Pub = {
  firm: string; phone: string | null; slug: string | null; title: string; starts_at: string; minutes: number; days: number; last_day: string; status: string; source: string; pricing: string | null; team: string | null; vat: number; discount: number; total: number;
  paid: number; payment_note: string | null; cancel_hours: number; started_at: string | null; finished_at: string | null; report: string | null; rating: number | null; can_cancel: boolean; can_rate: boolean; claimed: boolean; can_claim: boolean;
  items: { kind: string; name: string; qty: number; unit: string; price: number }[]; warranties: { kind: string; name: string; serial: string | null; months: number; starts: string; until: string; valid: boolean }[];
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

async function claim(f: FormData) {
  "use server";
  const token = String(f.get("token") ?? "");
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_warranty", { p_token: token, p_note: String(f.get("note") ?? "") });
  redirect(`/d/${token}${error || data !== "ok" ? `?hata=${encodeURIComponent(data === "eksik" ? "Sorunu birkaç kelimeyle yazın." : data === "suresi" ? "Garanti süresi dolmuş." : "Talep gönderilemedi, firmayı arayın.")}` : "?garanti=1"}`);
}

const TITLE: Record<string, string> = { talep: "Talebinizi aldık", planli: "Randevunuz hazır", basladi: "Usta çalışıyor", bitti: "İşiniz tamamlandı", iptal: "Randevu iptal edildi" };

export default async function MusteriSayfasi({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ yeni?: string; hata?: string; puan?: string; garanti?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_job", { p_token: token });
  if (!data) notFound();
  const j = data as Pub, open = j.status === "talep" || j.status === "planli", sum = Number(j.total), left = Math.max(0, sum - Number(j.paid));
  return (
    <div className="auth" style={{ maxWidth: 560 }}>
      <p className="muted" style={{ margin: 0 }}>{j.firm}</p>
      <h1 style={{ fontSize: 32 }}>{TITLE[j.status]}</h1>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      {sp.puan && <p className="note" role="status">Teşekkür ederiz, puanınız firmaya iletildi.</p>}
      {sp.garanti && <p className="note" role="status">Garanti talebiniz firmaya iletildi. Gün belirlemek için sizi arayacaklar.</p>}
      <p style={{ fontSize: 20, margin: "14px 0 4px", textDecoration: j.status === "iptal" ? "line-through" : undefined }}><b>{fdate(localDate(j.starts_at), true)}, {j.days > 1 ? `${hour(j.starts_at)}, ${j.days} gün (${fdate(j.last_day)} bitiş)` : span(j.starts_at, j.minutes)}</b></p>
      <p style={{ margin: 0 }}>{[j.title, j.team].filter(Boolean).join(" · ")}</p>
      {j.status === "talep" && <p className="note" style={{ marginTop: 14 }}>Firma onaylayınca randevunuz kesinleşir. Sizi arayabilir ya da WhatsApp&apos;tan yazabilirler; bu saat sizin için tutuluyor.</p>}
      {j.status === "basladi" && j.started_at && <p className="muted">{hour(j.started_at)} itibarıyla başladı.</p>}
      {j.report && <p className="note" style={{ marginTop: 14 }}>Yapılanlar: {j.report}</p>}
      {j.status !== "iptal" && (sum > 0 || j.items.length > 0) && (
        <ul className="list" style={{ marginTop: 10 }}>
          {j.items.map((i, n) => <li key={n}><span>{i.name} {(i.kind === "malzeme" || Number(i.qty) !== 1) && <span className="muted">{amount(i.qty, i.unit)}</span>}</span><span>{Number(i.price) > 0 ? tl(Number(i.qty) * Number(i.price)) : "dahil"}</span></li>)}
          {Number(j.discount) > 0 && <li><span>İndirim</span><span>−{tl(j.discount)}</span></li>}
          <li><span><b>Toplam</b> <span className="muted">{j.vat ? `%${j.vat} KDV dahil` : VATS[0].toLocaleLowerCase("tr")}</span></span><b>{tl(sum)}</b></li>
          {Number(j.paid) > 0 && <li><span>Ödenen</span><b>{tl(j.paid)}</b></li>}
          <li><span>{left > 0 ? (j.status === "bitti" ? "Ödenecek" : "İş bitince ödenecek") : "Ödeme tamam"}</span><b>{tl(left)}</b></li>
        </ul>
      )}
      {j.pricing === "baslayan" && open && <p className="muted">Bu, başlangıç fiyatıdır. Kesin tutar yerinde belli olur, onayınız alınmadan iş yapılmaz.</p>}
      {j.pricing === "kesif" && open && <p className="muted">Usta yerinde bakacak, ardından size yazılı teklif gönderilecek.</p>}
      {j.status !== "iptal" && j.status !== "talep" && left > 0 && j.payment_note && <p className="note" style={{ whiteSpace: "pre-line", marginTop: 14 }}>{j.payment_note}</p>}
      {j.warranties.length > 0 && (
        <section className="badge" aria-label="Garanti belgesi">
          <h2>Garanti belgesi</h2>
          <ul className="list">{j.warranties.map((w, n) => <li key={n}><span><b>{w.kind === "urun" ? w.name : "İşçilik"}</b> <span className="muted">{months(w.months)}{w.serial && ` · seri no ${w.serial}`}</span></span><span>{w.valid ? `${ydate(w.until)} tarihine kadar` : <span className="muted">{ydate(w.until)} bitti</span>}</span></li>)}</ul>
          <p className="muted" style={{ margin: "8px 0 0" }}>{j.firm}, {ydate(localDate(j.finished_at!))}. Kullanım hatası garanti dışıdır.</p>
          {j.claimed ? !sp.garanti && <p style={{ margin: "8px 0 0" }}>Garanti talebiniz iletildi, firma sizi arayacak.</p> : j.can_claim && (
            <details className="noprint" style={{ marginTop: 6 }}><summary className="more">Sorun mu çıktı? Garanti talebi gönder</summary>
              <form action={claim}><input type="hidden" name="token" value={token} /><label>Sorun nedir?<textarea name="note" required minLength={5} maxLength={300} placeholder="Ör. batarya dipten damlatıyor" /></label><button>Talebi gönder</button></form>
            </details>
          )}
        </section>
      )}
      {j.can_rate && (
        <form action={rate} style={{ marginTop: 20 }}>
          <input type="hidden" name="token" value={token} />
          <h2 style={{ fontSize: 19, marginBottom: 4 }}>İşten memnun kaldınız mı?</h2>
          <fieldset className="stars" aria-label="Puanınız">{[5, 4, 3, 2, 1].map((n) => <label key={n}><input type="radio" name="rating" value={n} required aria-label={`${n} yıldız`} />★</label>)}</fieldset>
          <label>Eklemek istediğiniz (isteğe bağlı)<input name="note" maxLength={300} /></label>
          <button>Puanı gönder</button>
        </form>
      )}
      {j.rating && !sp.puan && <p className="muted">Verdiğiniz puan: {j.rating} / 5</p>}
      <p style={{ marginTop: 22 }}>{j.phone && <a className="btn ghost" href={`tel:${j.phone.replace(/[^\d+]/g, "")}`}>Firmayı ara: {j.phone}</a>} {j.slug && !open && j.status !== "basladi" && <Link href={`/r/${j.slug}`}>Yeni servis talebi</Link>}</p>
      {open && (j.can_cancel ? (
        <details style={{ marginTop: 10 }}><summary className="more">Randevuyu iptal et</summary>
          <p className="muted">Yalnızca bu randevu iptal olur, geri alamazsınız.</p>
          <form action={cancel}><input type="hidden" name="token" value={token} /><button className="danger">Evet, iptal et</button></form>
        </details>
      ) : <p className="muted">Randevuya {j.cancel_hours} saatten az kaldığı için değişikliği telefonla yapın.</p>)}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>{sp.yeni && "Bu sayfayı kaydedin. "}UstaPlan ile hazırlandı · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
    </div>
  );
}
