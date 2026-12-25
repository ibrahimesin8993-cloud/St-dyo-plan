import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, OCCASION, SHORT_DAYS, addDays, clock, fdate, isDate, tl, weekday, type Kind } from "@/lib/util";

type Pub = {
  name: string; kind: Kind; phone: string | null; address: string | null; open_days: number[]; open_from: number; open_to: number; max_party: number;
  stay_minutes: number; grace_minutes: number; cancel_hours: number; deposit_from: number | null; deposit_per: number; active: boolean; today: string; closed: string[]; areas: string[];
};

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisin.",
  eksik: "Ad soyad ve geçerli bir telefon numarası gerekli.",
  kapali: "Bu işletme şu an online rezervasyon almıyor.",
  kisi: "Bu kişi sayısı için işletmeyi telefonla ara.",
  tarih: "Bu gün için rezervasyon alınmıyor, başka bir gün seç.",
  dolu: "Bu saat az önce doldu, başka bir saat seç.",
  limit: "Bu telefonla bekleyen çok sayıda rezervasyon var. Değişiklik için işletmeyi ara.",
};

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const path = `/r/${encodeURIComponent(g("slug"))}`;
  if (!isDate(g("day")) || !/^\d{1,4}$/.test(g("minute"))) redirect(path);
  const q = new URLSearchParams({ k: g("party"), d: g("day"), ...(g("area") ? { b: g("area") } : {}) });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_reservation", {
    p_slug: g("slug"), p_day: g("day"), p_minute: Number(g("minute")), p_party: Number(g("party")) || 0, p_area: g("area"),
    p_name: g("name"), p_phone: g("phone"), p_occasion: g("occasion") || null, p_note: g("note"), p_consent: f.get("consent") === "on",
  });
  const r = data as { s: string; token?: string } | null;
  if (!error && r?.s === "ok") redirect(`/d/${r.token}?yeni=1`);
  if (r?.s !== "dolu") q.set("s", g("minute"));
  q.set("hata", error || !r ? "Bir sorun oluştu, tekrar dene." : MSG[r.s] ?? "Rezervasyon alınamadı.");
  redirect(`${path}?${q}`);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_restaurant", { p_slug: slug });
  return { title: data ? `${(data as Pub).name} · Masa rezervasyonu` : "Masa rezervasyonu", robots: { index: false } };
}

export default async function Booking({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_restaurant", { p_slug: slug });
  if (!data) notFound();
  const v = data as Pub, base = `/r/${slug}`;
  const call = v.phone ? <a href={`tel:${v.phone.replace(/[^\d+]/g, "")}`}>{v.phone}</a> : "işletme";
  const shell = (body: React.ReactNode) => (
    <div className="auth" style={{ maxWidth: 640, margin: "min(8vh,40px) auto" }}>
      <p className="muted" style={{ margin: 0 }}>{KINDS[v.kind]}</p>
      <h1 style={{ fontSize: 34 }}>{v.name}</h1>
      {(v.address || v.phone) && <p className="muted" style={{ marginTop: 4 }}>{v.address}{v.address && v.phone && " · "}{v.phone && call}</p>}
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>MasaPlan ile hazırlandı · <Link href="/yasal/misafir">Aydınlatma metni</Link></p>
    </div>
  );
  if (!v.active || !v.areas.length) return shell(<p className="note">Şu an internetten rezervasyon alınmıyor. Lütfen telefonla ara.</p>);

  const party = /^\d+$/.test(sp.k ?? "") && Number(sp.k) >= 1 && Number(sp.k) <= v.max_party ? Number(sp.k) : undefined;
  const days: string[] = [];
  for (let i = 0; days.length < 14 && i < 45; i++) {
    const d = addDays(v.today, i);
    if (v.open_days.includes(weekday(d)) && !v.closed.includes(d)) days.push(d);
  }
  const day = isDate(sp.d) && days.includes(sp.d) ? sp.d : undefined;
  const area = sp.b && v.areas.includes(sp.b) ? sp.b : undefined;
  let slots: number[] = [];
  if (party && day) {
    const { data: s } = await supabase.rpc("public_slots", { p_slug: slug, p_day: day, p_party: party, p_area: area ?? "" });
    slots = (s ?? []) as number[];
  }
  const slot = slots.find((x) => String(x) === sp.s);
  const q = (o: Record<string, string | undefined>) => base + "?" + new URLSearchParams(Object.entries({ k: party ? String(party) : undefined, d: day, b: area, ...o }).filter(([, x]) => x) as [string, string][]);
  const deposit = party && v.deposit_from && party >= v.deposit_from ? party * Number(v.deposit_per) : 0;

  return shell(
    <>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <h2 style={{ margin: "20px 0 8px", fontSize: 20 }}>Kaç kişisiniz?</h2>
      <div className="slots">{[...Array(v.max_party)].map((_, i) => <Link key={i} scroll={false} className={party === i + 1 ? "on" : ""} href={q({ k: String(i + 1) })}>{i + 1}</Link>)}</div>
      <p className="muted">{v.max_party} kişiden kalabalıksanız {v.phone ? <>arayın: {call}</> : "işletmeyi arayın"}.</p>
      {party && (
        <>
          <h2 style={{ margin: "20px 0 8px", fontSize: 20 }}>Hangi gün?</h2>
          <div className="chips">{days.map((d) => <Link key={d} scroll={false} className={d === day ? "on" : ""} href={q({ d })}>{d === v.today ? "Bugün" : `${SHORT_DAYS[weekday(d)]} ${fdate(d)}`}</Link>)}</div>
        </>
      )}
      {party && day && (
        <>
          {v.areas.length > 1 && <div className="chips"><Link scroll={false} className={!area ? "on" : ""} href={q({ b: undefined })}>Bölüm fark etmez</Link>{v.areas.map((a) => <Link key={a} scroll={false} className={a === area ? "on" : ""} href={q({ b: a })}>{a}</Link>)}</div>}
          <h2 style={{ margin: "20px 0 8px", fontSize: 20 }}>Saat kaçta?</h2>
          {slots.length ? <div className="slots">{slots.map((x) => <Link key={x} scroll={false} className={x === slot ? "on" : ""} href={q({ s: String(x) })}>{clock(x)}{x >= 1440 && " (gece)"}</Link>)}</div>
            : <p className="note">{area ? `${area} bölümünde` : "Bu gün"} {party} kişilik boş masa kalmadı. {area ? "Başka bölüm ya da gün" : "Başka bir gün"} seç.</p>}
        </>
      )}
      {party && day && slot !== undefined && (
        <form action={request} style={{ marginTop: 24 }}>
          <h2 style={{ marginBottom: 8, fontSize: 20 }}>Bilgileriniz</h2>
          <p className="note">
            <b>{fdate(day, true)}, {clock(slot)}{slot >= 1440 && ` (${fdate(addDays(day, 1))} gecesi)`} · {party} kişi</b>{area && ` · ${area}`}. Masa {v.stay_minutes} dakika sizin için ayrılır, {v.grace_minutes} dakika beklenir.
            {deposit > 0 && <><br />{v.deposit_from} kişi ve üzeri için {tl(deposit)} kapora istenir ({tl(v.deposit_per)} / kişi). Tutar hesabınızdan düşülür; kapora ulaşınca masa kesinleşir. {v.cancel_hours} saat öncesine kadar iptal ederseniz iadesi için işletmeyle görüşün.</>}
          </p>
          <input type="hidden" name="slug" value={slug} /><input type="hidden" name="party" value={party} /><input type="hidden" name="day" value={day} /><input type="hidden" name="minute" value={slot} /><input type="hidden" name="area" value={area ?? ""} />
          <label>Ad soyad<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
          <label>Telefon<input name="phone" type="tel" required maxLength={30} placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <label>Özel bir gün mü?<select name="occasion" defaultValue=""><option value="">Hayır</option>{Object.entries(OCCASION).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label>Not (isteğe bağlı)<input name="note" maxLength={300} placeholder="Ör. pencere kenarı, mama sandalyesi" /></label>
          <p className="muted" style={{ fontSize: 13 }}>Alerji gibi sağlık bilgilerini buraya yazmayın, telefonda ya da masada söyleyin.</p>
          <label className="check"><input type="checkbox" name="consent" required /><span><Link href="/yasal/misafir" target="_blank">Aydınlatma metnini</Link> okudum; rezervasyonum için telefon ve WhatsApp ile bana ulaşılmasını kabul ediyorum.</span></label>
          <button style={{ width: "100%" }}>{deposit > 0 ? "Rezervasyon iste" : "Masayı ayırt"}</button>
        </form>
      )}
    </>,
  );
}
