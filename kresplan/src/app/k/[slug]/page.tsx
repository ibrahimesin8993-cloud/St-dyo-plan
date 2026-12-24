import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RELATIONS, tl, today } from "@/lib/util";

type Klass = { id: string; name: string; ages: string | null; monthly_fee: number | null; seats_left: number };
type Pub = { name: string; phone: string | null; city: string | null; active: boolean; classes: Klass[] };

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisin.",
  eksik: "Çocuğun adı ve doğum tarihi, veli adı ve geçerli bir telefon numarası gerekli.",
  kapali: "Bu okul şu an online ön kayıt almıyor.",
  zaten: "Çocuğun ön kaydı zaten alınmış. Okul seni arayacak.",
  limit: "Bu telefon numarasıyla çok fazla başvuru yapıldı. Lütfen okulun dönüşünü bekle.",
};

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const base = `/k/${encodeURIComponent(g("slug"))}?p=${encodeURIComponent(g("class"))}`;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_registration", {
    p_slug: g("slug"), p_class: g("class"), p_child: g("child"), p_birth: g("birth") || null, p_guardian: g("guardian"), p_relation: g("relation"),
    p_phone: g("phone"), p_email: g("email"), p_consent: f.get("consent") === "on",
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
  const sel = c.classes.find((x) => x.id === sp.p) ?? (c.classes.length === 1 ? c.classes[0] : undefined);
  const shell = (body: React.ReactNode) => (
    <div className="auth" style={{ maxWidth: 680 }}>
      <p className="muted" style={{ margin: 0 }}>Kreş ve anaokulu{c.city ? ` · ${c.city}` : ""}</p>
      <h1>{c.name}</h1>
      <p className="muted">Online ön kayıt{c.phone && <> · Bilgi için: <a href={`tel:${c.phone.replace(/[^0-9+]/g, "")}`}>{c.phone}</a></>}</p>
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>KreşPlan ile hazırlandı · <Link href="/yasal/veli">Aydınlatma metni</Link></p>
    </div>
  );
  if (!c.active || !c.classes.length) return shell(<p className="note">Şu an online ön kayıt alınmıyor. Lütfen okulu telefonla ara.</p>);
  if (sp.tamam) {
    return shell(
      <div className="note" style={{ fontSize: 16 }} role="status">
        <b>Ön kaydın alındı.</b>{sel && <> Seçtiğin sınıf: {sel.name}.</>} Okul seni arayıp tanışma görüşmesi için gün belirleyecek. Bu aşamada sağlık raporu veya kimlik göndermen gerekmez.
      </div>,
    );
  }
  return shell(
    <>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <h3 style={{ margin: "16px 0 8px" }}>1. Sınıfı seç</h3>
      {c.classes.map((p) => (
        <Link key={p.id} href={`/k/${slug}?p=${p.id}`} className={`cls${p.id === sel?.id ? " sel" : ""}`} aria-current={p.id === sel?.id || undefined}>
          <b>{p.name}{p.ages && ` · ${p.ages}`}</b>
          <span>{Number(p.monthly_fee) > 0 && `${tl(p.monthly_fee)} / ay · `}{p.seats_left > 0 ? `${p.seats_left} boş yer` : "Dolu, sıraya yazılırsın"}</span>
        </Link>
      ))}
      <p className="muted">Hangi sınıfın uygun olduğundan emin değilsen en yakın yaş grubunu seç, okul seninle birlikte netleştirir.</p>
      {sel && (
        <form action={request}>
          <h3 style={{ margin: "16px 0 8px" }}>2. Bilgiler</h3>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="class" value={sel.id} />
          <label>Çocuğun adı soyadı<input name="child" required minLength={2} maxLength={100} autoComplete="off" /></label>
          <label>Çocuğun doğum tarihi<input name="birth" type="date" required max={today()} /></label>
          <label>Senin adın soyadın<input name="guardian" required minLength={2} maxLength={100} autoComplete="name" /></label>
          <label>Yakınlığın<select name="relation">{RELATIONS.slice(0, 4).concat("Diğer").map((r) => <option key={r}>{r}</option>)}</select></label>
          <label>Telefon<input name="phone" type="tel" required placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <label>E-posta (isteğe bağlı)<input name="email" type="email" autoComplete="email" /></label>
          <label className="check">
            <input type="checkbox" name="consent" required />
            <span><Link href="/yasal/veli" target="_blank">Aydınlatma metnini</Link> okudum. Çocuğun velisi veya vasisiyim; ön kayıt için benimle telefon ve WhatsApp üzerinden iletişime geçilmesini kabul ediyorum.</span>
          </label>
          <button style={{ width: "100%" }}>Ön kayıt yaptır</button>
        </form>
      )}
    </>,
  );
}
