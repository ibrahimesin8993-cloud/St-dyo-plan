import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, SPORTS, priceAt, type Field } from "@/lib/venue";
import { SHORT_DAYS, addDays, at, fdate, freeSlots, hourLabel, isDate, today, tl, weekday } from "@/lib/util";

type Pub = {
  name: string; kind: keyof typeof KINDS; open_days: number[]; open_from: number; open_to: number;
  deposit: number; deposit_note: string | null; active: boolean; fields: Field[];
};

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisin.",
  eksik: "Ad soyad ve geçerli bir telefon numarası gerekli.",
  kapali: "Bu tesis şu an online rezervasyon almıyor.",
  tarih: "Bu saat artık uygun değil, başka bir saat seç.",
  dolu: "Bu saat az önce doldu, başka bir saat seç.",
  limit: "Bu telefon numarasıyla çok fazla bekleyen talep var. Lütfen tesisin dönüşünü bekle.",
};

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const slug = g("slug");
  const base = `/r/${encodeURIComponent(slug)}?s=${encodeURIComponent(g("field"))}&d=${g("date")}&t=${g("time")}`;
  if (!isDate(g("date")) || !/^\d\d:\d\d$/.test(g("time"))) redirect(`/r/${encodeURIComponent(slug)}`);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_booking", {
    p_slug: slug, p_field: g("field"), p_starts: at(g("date"), g("time")),
    p_name: g("name"), p_phone: g("phone"), p_team: g("team"), p_consent: f.get("consent") === "on",
  });
  if (error) redirect(base + "&hata=" + encodeURIComponent("Bir sorun oluştu, tekrar dene."));
  if (data !== "ok") redirect(base + "&hata=" + encodeURIComponent(MSG[String(data)] ?? "Talep gönderilemedi."));
  redirect(`${base}&tamam=1`);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_venue", { p_slug: slug });
  return { title: data ? `${(data as Pub).name} · Online saha rezervasyonu` : "Online saha rezervasyonu", robots: { index: false } };
}

export default async function Booking({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_venue", { p_slug: slug });
  if (!data) notFound();
  const v = data as Pub;
  const t = today();
  const base = `/r/${slug}`;

  const shell = (body: React.ReactNode) => (
    <div className="auth" style={{ maxWidth: 680 }}>
      <p className="muted" style={{ margin: 0 }}>{KINDS[v.kind]}</p>
      <h1>{v.name}</h1>
      <p className="muted">Online saha rezervasyonu</p>
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>SahaPlan ile hazırlandı · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
    </div>
  );

  if (!v.active || !v.fields.length) return shell(<p className="note">Şu an online rezervasyon alınmıyor. Lütfen tesisi telefonla ara.</p>);

  const field = v.fields.find((x) => x.id === sp.s) ?? (v.fields.length === 1 ? v.fields[0] : undefined);
  if (sp.tamam && field && isDate(sp.d) && sp.t) {
    const price = priceAt(field, Number(sp.t.slice(0, 2)));
    return shell(
      <div className="note" style={{ fontSize: 16 }}>
        <b>Talebin alındı.</b> {field.name} · {fdate(sp.d, true)} saat {sp.t} · {tl(price)}.
        {Number(v.deposit) > 0
          ? <> Rezervasyonun, <b>{tl(v.deposit)} kapora</b> tesise ulaşınca kesinleşir; tesis seni arayacak ya da WhatsApp&apos;tan yazacak.{v.deposit_note && <><br /><br /><b>Kapora bilgisi:</b> {v.deposit_note}</>}</>
          : <> Tesis onaylayınca seninle iletişime geçilecek.</>}
      </div>,
    );
  }

  const days: string[] = [];
  for (let i = 0; days.length < 14 && i < 30; i++) {
    const d = addDays(t, i);
    if (v.open_days.includes(weekday(d))) days.push(d);
  }
  const day = isDate(sp.d) && days.includes(sp.d) ? sp.d : undefined;

  let slots: string[] = [];
  if (field && day) {
    const { data: busy } = await supabase.rpc("public_busy", { p_slug: slug, p_field: field.id, p_from: at(day, "00:00"), p_to: at(addDays(day, 1), "00:00") });
    slots = freeSlots({
      date: day, start: hourLabel(v.open_from), end: hourLabel(v.open_to), minutes: field.slot_minutes,
      step: field.slot_minutes % 60 === 0 ? 60 : 30,
      busy: (busy ?? []) as { starts_at: string; ends_at: string }[], notBefore: Date.now() + 3600_000,
    });
  }
  const time = sp.t && slots.includes(sp.t) ? sp.t : undefined;
  const q = (o: Record<string, string | undefined>) => base + "?" + new URLSearchParams(Object.entries({ s: field?.id, d: day, ...o }).filter(([, x]) => x) as [string, string][]).toString();

  return shell(
    <>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <h3 style={{ margin: "16px 0 8px" }}>1. Saha</h3>
      <div className="chips">
        {v.fields.map((x) => (
          <Link key={x.id} className={x.id === field?.id ? "on" : ""} href={q({ s: x.id, t: undefined })}>
            {x.name} · {SPORTS[x.sport] ?? x.sport} · {x.slot_minutes} dk
          </Link>
        ))}
      </div>
      {field && (
        <>
          <p className="muted" style={{ marginTop: -4 }}>
            {tl(field.price)}{field.peak_price != null && Number(field.peak_price) !== Number(field.price) && <> · {hourLabel(field.peak_from)} sonrası {tl(field.peak_price)}</>} (seans başına)
          </p>
          <h3 style={{ margin: "16px 0 8px" }}>2. Gün</h3>
          <div className="chips">
            {days.map((d) => (
              <Link key={d} className={d === day ? "on" : ""} href={q({ d, t: undefined })}>{SHORT_DAYS[weekday(d)]} {fdate(d)}</Link>
            ))}
          </div>
        </>
      )}
      {field && day && (
        <>
          <h3 style={{ margin: "16px 0 8px" }}>3. Saat</h3>
          {slots.length ? (
            <div className="slots">{slots.map((x) => <Link key={x} className={x === time ? "on" : ""} href={q({ t: x })}>{x}</Link>)}</div>
          ) : <p className="muted">Bu günde boş saat kalmadı, başka bir gün seç.</p>}
        </>
      )}
      {field && day && time && (
        <form action={request} style={{ marginTop: 20 }}>
          <h3 style={{ marginBottom: 8 }}>4. Bilgilerin</h3>
          <p className="note">
            {field.name} · {fdate(day, true)} · {time} · <b>{tl(priceAt(field, Number(time.slice(0, 2))))}</b>
            {Number(v.deposit) > 0 && <><br />Kesinleşmesi için {tl(v.deposit)} kapora istenir; kalan tutar sahada ödenir.</>}
          </p>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="field" value={field.id} />
          <input type="hidden" name="date" value={day} />
          <input type="hidden" name="time" value={time} />
          <label>Ad soyad<input name="name" required minLength={2} autoComplete="name" /></label>
          <label>Telefon<input name="phone" type="tel" required placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <label>Takım adı (isteğe bağlı)<input name="team" maxLength={80} /></label>
          <label className="check">
            <input type="checkbox" name="consent" required />
            <span><Link href="/yasal/musteri" target="_blank">Aydınlatma metnini</Link> okudum; rezervasyonum için benimle telefon ve WhatsApp üzerinden iletişime geçilmesini kabul ediyorum.</span>
          </label>
          <button style={{ width: "100%" }}>Rezervasyon talep et</button>
        </form>
      )}
    </>,
  );
}
