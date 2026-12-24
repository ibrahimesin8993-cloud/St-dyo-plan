import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { tl } from "@/lib/util";

type Pack = { id: string; name: string; license: string; drive_hours: number; price: number };
type Pub = { name: string; phone: string | null; city: string | null; active: boolean; packages: Pack[] };

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisin.",
  eksik: "Ad soyad, paket ve geçerli bir telefon numarası gerekli.",
  kapali: "Bu kurs şu an online ön kayıt almıyor.",
  zaten: "Bu paket için ön kaydın zaten alınmış. Kurs seni arayacak.",
  limit: "Bu telefon numarasıyla çok fazla başvuru yapıldı. Lütfen kursun dönüşünü bekle.",
};

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const base = `/k/${encodeURIComponent(g("slug"))}?p=${encodeURIComponent(g("package"))}`;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_registration", {
    p_slug: g("slug"), p_package: g("package"), p_name: g("name"), p_phone: g("phone"), p_email: g("email"),
    p_guardian: g("guardian"), p_consent: f.get("consent") === "on",
  });
  if (error) redirect(base + "&hata=" + encodeURIComponent("Bir sorun oluştu, tekrar dene."));
  if (data !== "ok") redirect(base + "&hata=" + encodeURIComponent(MSG[String(data)] ?? "Ön kayıt gönderilemedi."));
  redirect(base + "&tamam=1");
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_school", { p_slug: slug });
  return { title: data ? `${(data as Pub).name} · Online ön kayıt` : "Online ön kayıt", robots: { index: false } };
}

export default async function OnKayit({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_school", { p_slug: slug });
  if (!data) notFound();
  const c = data as Pub;
  const sel = c.packages.find((x) => x.id === sp.p) ?? (c.packages.length === 1 ? c.packages[0] : undefined);
  const shell = (body: React.ReactNode) => (
    <div className="auth" style={{ maxWidth: 680 }}>
      <p className="muted" style={{ margin: 0 }}>Sürücü kursu{c.city ? ` · ${c.city}` : ""}</p>
      <h1>{c.name}</h1>
      <p className="muted">Online ön kayıt{c.phone && <> · Bilgi için: <a href={`tel:${c.phone.replace(/[^0-9+]/g, "")}`}>{c.phone}</a></>}</p>
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>SürücüPlan ile hazırlandı · <Link href="/yasal/kursiyer">Aydınlatma metni</Link></p>
    </div>
  );
  if (!c.active || !c.packages.length) return shell(<p className="note">Şu an online ön kayıt alınmıyor. Lütfen kursu telefonla ara.</p>);
  if (sp.tamam) {
    return shell(
      <div className="note" style={{ fontSize: 16 }} role="status">
        <b>Ön kaydın alındı.</b>{sel && <> Seçtiğin paket: {sel.name}.</>} Kurs seni arayıp kaydı tamamlayacak. Hazırlık için gereken evrak: kimlik, öğrenim belgesi, 2 biyometrik fotoğraf, sürücü olur raporu ve adli sicil belgesi (18 yaş altı için veli muvafakatnamesi).
      </div>,
    );
  }
  return shell(
    <>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <h3 style={{ margin: "16px 0 8px" }}>1. Paketini seç</h3>
      {c.packages.map((p) => (
        <Link key={p.id} href={`/k/${slug}?p=${p.id}`} className={`cls${p.id === sel?.id ? " sel" : ""}`} aria-current={p.id === sel?.id || undefined}>
          <b>{p.name}{Number(p.price) > 0 && ` · ${tl(p.price)}`}</b>
          <span>{p.license} sınıfı · {p.drive_hours} saat direksiyon eğitimi</span>
        </Link>
      ))}
      <p className="muted">Sınav harçları ve belge ücretleri dahil olmayabilir; kursa sor.</p>
      {sel && (
        <form action={request}>
          <h3 style={{ margin: "16px 0 8px" }}>2. Bilgilerin</h3>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="package" value={sel.id} />
          <label>Ad soyad<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
          <label>Telefon<input name="phone" type="tel" required placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <label>E-posta (isteğe bağlı)<input name="email" type="email" autoComplete="email" /></label>
          <label>18 yaşından küçüksen veli adı<input name="guardian" maxLength={100} /></label>
          <label className="check">
            <input type="checkbox" name="consent" required />
            <span><Link href="/yasal/kursiyer" target="_blank">Aydınlatma metnini</Link> okudum; kaydım için benimle telefon ve WhatsApp üzerinden iletişime geçilmesini kabul ediyorum. (18 yaş altıysan bu onayı velin vermeli.)</span>
          </label>
          <button style={{ width: "100%" }}>Ön kayıt yaptır</button>
        </form>
      )}
    </>,
  );
}
