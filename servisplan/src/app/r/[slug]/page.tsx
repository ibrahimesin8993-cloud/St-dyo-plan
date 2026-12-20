import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/shop";
import { SHORT_DAYS, addDays, at, fdate, freeSlots, hhmm, isDate, today, tl, weekday } from "@/lib/util";

type Pub = {
  name: string; kind: keyof typeof KINDS; phone: string | null; bays: number; work_days: number[]; work_start: string; work_end: string; active: boolean;
  services: { id: string; name: string; minutes: number; price: number }[];
};

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için açık rıza kutusunu işaretlemelisin.",
  eksik: "Ad soyad, geçerli bir telefon numarası ve plaka gerekli.",
  kapali: "Bu işletme şu an online randevu almıyor.",
  tarih: "Bu saat artık uygun değil, başka bir saat seç.",
  dolu: "Bu saat az önce doldu, başka bir saat seç.",
  limit: "Bu telefon numarasıyla çok fazla bekleyen talep var. Lütfen işletmenin onayını bekle.",
};

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const slug = g("slug");
  const base = `/r/${encodeURIComponent(slug)}?h=${g("service")}&d=${g("date")}&t=${g("time")}`;
  if (!isDate(g("date")) || !/^\d\d:\d\d$/.test(g("time"))) redirect(`/r/${encodeURIComponent(slug)}`);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_appointment", {
    p_slug: slug, p_service: g("service"), p_starts: at(g("date"), g("time")),
    p_name: g("name"), p_phone: g("phone"), p_email: g("email"), p_plate: g("plate"), p_consent: f.get("consent") === "on",
  });
  if (error) redirect(base + "&hata=" + encodeURIComponent("Bir sorun oluştu, tekrar dene."));
  if (data !== "ok") redirect(base + "&hata=" + encodeURIComponent(MSG[String(data)] ?? "Talep gönderilemedi."));
  redirect(`/r/${encodeURIComponent(slug)}?tamam=1&d=${g("date")}&t=${g("time")}`);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_shop", { p_slug: slug });
  return { title: data ? `${(data as Pub).name} · Online randevu` : "Online randevu", robots: { index: false } };
}

export default async function Booking({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_shop", { p_slug: slug });
  if (!data) notFound();
  const c = data as Pub;
  const t = today();
  const base = `/r/${slug}`;

  const shell = (body: React.ReactNode) => (
    <div className="auth" style={{ maxWidth: 640 }}>
      <p className="muted" style={{ margin: 0 }}>{KINDS[c.kind]}</p>
      <h1>{c.name}</h1>
      <p className="muted">Online randevu{c.phone ? <> · <a href={`tel:${c.phone}`}>{c.phone}</a></> : null}</p>
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>ServisPlan ile hazırlandı</p>
    </div>
  );

  if (!c.active || !c.services.length) return shell(<p className="note">Şu an online randevu alınmıyor. Lütfen doğrudan iletişime geç.</p>);
  if (sp.tamam && isDate(sp.d)) {
    return shell(
      <div className="note" style={{ fontSize: 16 }}>
        <b>Talebin alındı.</b> {fdate(sp.d, true)} saat {sp.t} için randevu talebin işletmeye iletildi. Onaylandığında seninle iletişime geçilecek.
      </div>,
    );
  }

  const svc = c.services.find((s) => s.id === sp.h) ?? (c.services.length === 1 ? c.services[0] : undefined);
  const days: string[] = [];
  for (let i = 0; days.length < 14 && i < 60; i++) {
    const d = addDays(t, i);
    if (c.work_days.includes(weekday(d))) days.push(d);
  }
  const day = isDate(sp.d) && days.includes(sp.d) ? sp.d : undefined;

  let slots: string[] = [];
  if (svc && day) {
    const { data: busy } = await supabase.rpc("public_busy", { p_slug: slug, p_from: at(day, "00:00"), p_to: at(addDays(day, 1), "00:00") });
    slots = freeSlots({
      date: day, start: hhmm(c.work_start), end: hhmm(c.work_end), minutes: svc.minutes,
      busy: (busy ?? []) as { starts_at: string; ends_at: string; bay: number }[], notBefore: Date.now() + 3600_000, bays: c.bays,
    });
  }
  const time = sp.t && slots.includes(sp.t) ? sp.t : undefined;
  const q = (o: Record<string, string | undefined>) => base + "?" + new URLSearchParams(Object.entries({ h: svc?.id, d: day, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  return shell(
    <>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <h3 style={{ margin: "16px 0 8px" }}>1. Hizmet</h3>
      <div className="chips">
        {c.services.map((s) => (
          <Link key={s.id} className={s.id === svc?.id ? "on" : ""} href={q({ h: s.id, t: undefined })}>
            {s.name} · {s.minutes} dk{Number(s.price) > 0 ? ` · ${tl(s.price)}` : ""}
          </Link>
        ))}
      </div>
      {svc && (
        <>
          <h3 style={{ margin: "16px 0 8px" }}>2. Gün</h3>
          <div className="chips">
            {days.map((d) => (
              <Link key={d} className={d === day ? "on" : ""} href={q({ d, t: undefined })}>{SHORT_DAYS[weekday(d)]} {fdate(d)}</Link>
            ))}
          </div>
        </>
      )}
      {svc && day && (
        <>
          <h3 style={{ margin: "16px 0 8px" }}>3. Saat</h3>
          {slots.length ? (
            <div className="slots">{slots.map((s) => <Link key={s} className={s === time ? "on" : ""} href={q({ t: s })}>{s}</Link>)}</div>
          ) : <p className="muted">Bu günde boş saat kalmadı, başka bir gün seç.</p>}
        </>
      )}
      {svc && day && time && (
        <form action={request} style={{ marginTop: 20 }}>
          <h3 style={{ marginBottom: 8 }}>4. Bilgilerin</h3>
          <p className="note">{svc.name} · {fdate(day, true)} · {time}</p>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="service" value={svc.id} />
          <input type="hidden" name="date" value={day} />
          <input type="hidden" name="time" value={time} />
          <label>Plaka<input name="plate" required placeholder="34 ABC 123" autoCapitalize="characters" /></label>
          <label>Ad soyad<input name="name" required minLength={2} autoComplete="name" /></label>
          <label>Telefon<input name="phone" type="tel" required placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <label>E-posta (isteğe bağlı)<input name="email" type="email" autoComplete="email" /></label>
          <label className="check">
            <input type="checkbox" name="consent" required />
            <span><Link href="/yasal/musteri" target="_blank">Aydınlatma metnini</Link> okudum; randevum ve aracımın bakım hatırlatmaları için benimle telefon / WhatsApp üzerinden iletişime geçilmesini kabul ediyorum.</span>
          </label>
          <button style={{ width: "100%" }}>Randevu talep et</button>
        </form>
      )}
    </>,
  );
}
