import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/center";
import { daysText, hhmm, tl } from "@/lib/util";

type PubGroup = {
  id: string; name: string; subject: string | null; teacher: string | null; days: number[];
  start_time: string; end_time: string; monthly_fee: number; seats_left: number;
};
type Pub = { name: string; kind: keyof typeof KINDS; phone: string | null; city: string | null; active: boolean; groups: PubGroup[] };

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metnini onaylamalısın.",
  eksik: "Öğrenci adı, veli adı ve geçerli bir telefon numarası gerekli.",
  kapali: "Bu kurum şu an online ön kayıt almıyor.",
  dolu: "Bu grubun kontenjanı az önce doldu. Başka bir grup seçebilir ya da kurumu arayabilirsin.",
  zaten: "Bu öğrenci için bu gruba zaten bir ön kayıt talebi var.",
  limit: "Bu telefon numarasıyla çok fazla bekleyen talep var. Lütfen kurumun dönüşünü bekle.",
};

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const slug = g("slug");
  const base = `/k/${encodeURIComponent(slug)}?g=${encodeURIComponent(g("group"))}`;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_enrollment", {
    p_slug: slug, p_group: g("group"), p_student: g("student"), p_grade: g("grade"),
    p_parent: g("parent"), p_phone: g("phone"), p_email: g("email"), p_consent: f.get("consent") === "on",
  });
  if (error) redirect(base + "&hata=" + encodeURIComponent("Bir sorun oluştu, tekrar dene."));
  if (data !== "ok") redirect(base + "&hata=" + encodeURIComponent(MSG[String(data)] ?? "Talep gönderilemedi."));
  redirect(`/k/${encodeURIComponent(slug)}?tamam=1&g=${encodeURIComponent(g("group"))}`);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_center", { p_slug: slug });
  return { title: data ? `${(data as Pub).name} · Online ön kayıt` : "Online ön kayıt", robots: { index: false } };
}

export default async function OnKayit({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_center", { p_slug: slug });
  if (!data) notFound();
  const c = data as Pub;
  const base = `/k/${slug}`;
  const sel = c.groups.find((x) => x.id === sp.g);

  const shell = (body: React.ReactNode) => (
    <div className="auth" style={{ maxWidth: 680 }}>
      <p className="muted" style={{ margin: 0 }}>{KINDS[c.kind]}{c.city ? ` · ${c.city}` : ""}</p>
      <h1>{c.name}</h1>
      <p className="muted">Online ön kayıt{c.phone ? <> · Bilgi için: <a href={`tel:${c.phone.replace(/[^0-9+]/g, "")}`}>{c.phone}</a></> : null}</p>
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>KursPlan ile hazırlandı</p>
    </div>
  );

  if (!c.active || !c.groups.length) return shell(<p className="note">Şu an online ön kayıt alınmıyor. Lütfen kurumla doğrudan iletişime geç.</p>);
  if (sp.tamam) {
    return shell(
      <div className="note" style={{ fontSize: 16 }}>
        <b>Ön kayıt talebin alındı.</b> {sel ? `"${sel.name}" grubu için ` : ""}talebin kuruma iletildi. Kurum seninle telefon veya WhatsApp üzerinden iletişime geçecek.
      </div>,
    );
  }

  return shell(
    <>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <h3 style={{ margin: "16px 0 8px" }}>1. Grup seç</h3>
      <div className="groups">
        {c.groups.map((x) => {
          const full = x.seats_left <= 0;
          const body = (
            <>
              <b>{x.name}</b>
              <span>{x.subject ? `${x.subject} · ` : ""}{daysText(x.days)} · {hhmm(x.start_time)}–{hhmm(x.end_time)}</span>
              <span>{x.teacher ? `${x.teacher} · ` : ""}{Number(x.monthly_fee) > 0 ? `${tl(x.monthly_fee)}/ay` : "Ücret için arayın"}</span>
              <span className={full ? "tag r" : "tag g"} style={{ marginTop: 6 }}>{full ? "Kontenjan dolu" : `${x.seats_left} kişilik yer var`}</span>
            </>
          );
          return full
            ? <div key={x.id} className="gcard full">{body}</div>
            : <Link key={x.id} href={`${base}?g=${x.id}#form`} className={"gcard" + (x.id === sel?.id ? " on" : "")}>{body}</Link>;
        })}
      </div>
      {sel && sel.seats_left > 0 && (
        <form action={request} style={{ marginTop: 20 }} id="form">
          <h3 style={{ marginBottom: 8 }}>2. Bilgiler</h3>
          <p className="note">{sel.name} · {daysText(sel.days)} {hhmm(sel.start_time)}</p>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="group" value={sel.id} />
          <label>Öğrencinin adı soyadı<input name="student" required minLength={2} /></label>
          <label>Sınıfı / seviyesi<input name="grade" placeholder="Ör. 7. sınıf" /></label>
          <label>Veli adı soyadı<input name="parent" required minLength={2} autoComplete="name" /></label>
          <label>Veli telefonu<input name="phone" type="tel" required placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <label>E-posta (isteğe bağlı)<input name="email" type="email" autoComplete="email" /></label>
          <label className="check">
            <input type="checkbox" name="consent" required />
            <span><Link href="/yasal/veli" target="_blank">Aydınlatma metnini</Link> okudum; ön kayıt ve bilgilendirme amacıyla benimle telefon ve WhatsApp üzerinden iletişime geçilmesini onaylıyorum.</span>
          </label>
          <button style={{ width: "100%" }}>Ön kayıt talebi gönder</button>
        </form>
      )}
    </>,
  );
}
