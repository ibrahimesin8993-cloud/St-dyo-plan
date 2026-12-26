import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, fdate, isDate, people, stamp, stay, tl, type Kind } from "@/lib/util";
import GuestFields from "../../app/GuestFields";

export const metadata: Metadata = { title: "Rezervasyonunuz", robots: { index: false }, referrer: "no-referrer" };

type Res = {
  inn: string; kind: Kind; phone: string | null; address: string | null; slug: string | null; check_in: string; check_out: string; check_in_time: string; check_out_time: string;
  adults: number; children: number; status: string; hold_until: string | null; rooms: string[] | null; total: number; paid: number; deposit: number; deposit_paid: number; deposit_note: string | null;
  cancel_days: number; can_cancel: boolean; can_register: boolean; registered: number; arrival_note: string | null;
};
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function cancel(f: FormData) {
  "use server";
  const token = String(f.get("token") ?? "");
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_booking", { p_token: token });
  const hata = error ? "Bir sorun oluştu, tekrar deneyin." : data === "gec" ? "İptal süresi geçti, lütfen tesisi arayın." : data !== "ok" ? "Bu rezervasyon artık değiştirilemiyor." : "";
  redirect(`/d/${token}${hata ? `?hata=${encodeURIComponent(hata)}` : ""}`);
}

const GUEST_MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretleyin.", eksik: "Ad, belge numarası ve doğum tarihini kontrol edin.", tckn: "T.C. kimlik numarası hatalı, rakamları kontrol edin.",
  var: "Bu kişi zaten eklenmiş.", dolu: "Rezervasyondaki kişi sayısı tamamlandı.", gecersiz: "Şu an kişi eklenemiyor, lütfen tesisi arayın.",
};
async function register(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim(), token = g("token");
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_guest", {
    p_token: token, p_name: g("name"), p_nationality: g("nationality"), p_doc_kind: g("doc_kind"), p_doc_no: g("doc_no"), p_birth: isDate(g("birth_date")) ? g("birth_date") : null, p_consent: f.get("consent") === "on",
  });
  redirect(`/d/${token}?${error || data !== "ok" ? `khata=${encodeURIComponent(GUEST_MSG[data as string] ?? "Bir sorun oluştu, tekrar deneyin.")}` : "eklendi=1"}#kimlik`);
}

export default async function MisafirSayfasi({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ yeni?: string; hata?: string; khata?: string; eklendi?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_reservation", { p_token: token });
  if (!data) notFound();
  const r = data as Res, open = r.status === "talep" || r.status === "onayli", waiting = Number(r.deposit) - Number(r.deposit_paid), left = Number(r.total) - Number(r.paid), all = r.adults + r.children;
  const title: Record<string, string> = { talep: waiting > 0 ? "Odanız sizin için tutuluyor" : "Talebinizi aldık", onayli: "Odanız ayrıldı", iceride: "Hoş geldiniz", cikti: "Bizi seçtiğiniz için teşekkürler", iptal: "Rezervasyon iptal edildi", gelmedi: "Bu rezervasyona gelinmedi", sure: "Kapora süresi doldu" };
  return (
    <div className="auth" style={{ maxWidth: 560 }}>
      <p className="muted" style={{ margin: 0 }}>{r.inn} · {KINDS[r.kind]}</p>
      <h1 style={{ fontSize: 32 }}>{title[r.status]}</h1>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <p style={{ fontSize: 20, margin: "14px 0 4px", textDecoration: r.status === "iptal" || r.status === "sure" ? "line-through" : undefined }}><b>{stay(r.check_in, r.check_out)}</b></p>
      <p style={{ margin: 0 }}>{r.rooms?.join(", ")} · {people(r)}</p>
      <p className="muted" style={{ margin: "4px 0" }}>{fdate(r.check_in, true)} saat {r.check_in_time} itibarıyla giriş, {fdate(r.check_out, true)} en geç {r.check_out_time} çıkış.</p>
      {r.address && <p className="muted"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.inn} ${r.address}`)}`} target="_blank" rel="noopener noreferrer">{r.address}</a></p>}
      {r.status === "talep" && (
        <div className="note" style={{ marginTop: 14 }}>
          {waiting > 0 ? <>Rezervasyonunuzun kesinleşmesi için <b>{tl(waiting)} kapora</b> bekleniyor{r.hold_until && <>; oda <b>{stamp(r.hold_until)}</b> saatine kadar tutuluyor</>}. Kapora toplam tutardan düşülür.{r.deposit_note ? <><br /><br /><span style={{ whiteSpace: "pre-line" }}>{r.deposit_note}</span></> : " Ödeme bilgisi için tesisle görüşün."}</> : "Tesis onaylayınca odanız kesinleşir. Sizi arayabilir ya da WhatsApp'tan yazabilirler."}
        </div>
      )}
      {r.status === "sure" && <p className="note warn">Kapora bekleme süresi geçti; oda yeniden satışa açıldı. Ödeme yaptıysanız hemen tesisi arayın.</p>}
      {(open || r.status === "iceride") && (
        <ul className="list" style={{ marginTop: 10 }}>
          <li><span>Toplam</span><b>{tl(r.total)}</b></li>{Number(r.paid) > 0 && <li><span>Ödenen</span><b>{tl(r.paid)}</b></li>}<li><span>Tesiste ödenecek</span><b>{tl(Math.max(0, left))}</b></li>
        </ul>
      )}
      {r.arrival_note && <><h2 style={{ fontSize: 19, margin: "20px 0 6px" }}>Varış bilgisi</h2><p className="note" style={{ whiteSpace: "pre-line" }}>{r.arrival_note}</p></>}
      {r.can_register && (
        <section id="kimlik">
          <h2 style={{ fontSize: 19, margin: "20px 0 6px" }}>Konaklayanlar <span className="muted">{r.registered} / {all}</span></h2>
          {sp.khata && <p className="err" role="alert">{sp.khata}</p>}
          {sp.eklendi && <p className="note" role="status">Kişi eklendi.{r.registered < all ? " Sıradaki kişiyi yazın." : " Herkes tamam, kapıda yalnızca kimliğinizi göstermeniz yeterli."}</p>}
          {r.registered < all ? (
            <form action={register} key={r.registered + (sp.khata ?? "")}>
              <p className="muted" style={{ marginTop: 0 }}>Tesisler, konaklayan herkesi kolluğa bildirmek zorundadır. Şimdi yazarsanız kapıda beklemezsiniz. Kimlik fotoğrafı istenmez; yazdığınız bilgiler bu sayfada yeniden gösterilmez.</p>
              <input type="hidden" name="token" value={token} />
              <GuestFields full />
              <label className="check"><input type="checkbox" name="consent" required /><span><Link href="/yasal/misafir" target="_blank">Aydınlatma metnini</Link> okudum; diğer konaklayanların bilgisini onların bilgisi dahilinde yazıyorum.</span></label>
              <button>Kişiyi ekle</button>
            </form>
          ) : !sp.eklendi && <p className="note">Konaklayanların bilgisi tamam. Düzeltme için tesisi arayın.</p>}
        </section>
      )}
      <p style={{ marginTop: 22 }}>{r.phone && <a className="btn ghost" href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}>Tesisi ara: {r.phone}</a>} {r.slug && !open && r.status !== "iceride" && <Link href={`/r/${r.slug}`}>Yeni rezervasyon yap</Link>}</p>
      {open && (r.can_cancel ? (
        <details style={{ marginTop: 10 }}><summary className="more">Rezervasyonu iptal et</summary>
          <p className="muted">Oda hemen başkasına açılır, geri alamazsınız.{Number(r.deposit_paid) > 0 && " Kapora iadeniz için tesisle görüşün."}</p>
          <form action={cancel}><input type="hidden" name="token" value={token} /><button className="danger">Evet, iptal et</button></form>
        </details>
      ) : <p className="muted">Girişe {r.cancel_days} günden az kaldığı için iptali telefonla yapın.</p>)}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>{sp.yeni && "Bu sayfayı kaydedin. "}PansiyonPlan ile hazırlandı · <Link href="/yasal/misafir">Aydınlatma metni</Link></p>
    </div>
  );
}
