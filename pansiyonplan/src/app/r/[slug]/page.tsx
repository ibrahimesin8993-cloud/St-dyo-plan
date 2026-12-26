import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, addDays, fdate, isDate, nights, stay, tl, type Kind } from "@/lib/util";

type Pub = {
  name: string; kind: Kind; phone: string | null; address: string | null; about: string | null; check_in_time: string; check_out_time: string; min_nights: number; ahead_days: number;
  deposit_pct: number; hold_hours: number; cancel_days: number; active: boolean; today: string; kinds: { kind: string; capacity: number; info: string | null; from: number }[];
};
type Avail = { problem: string | null; need: number | null; rooms: { kind: string; capacity: number; info: string | null; price: number; left: number }[] };

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisiniz.",
  eksik: "Ad soyad ve geçerli bir telefon numarası gerekli.",
  kapali: "Bu tesis şu an online rezervasyon almıyor.",
  kisi: "Kişi sayısını kontrol edin.",
  tarih: "Bu tarihler için online rezervasyon alınmıyor.",
  gece: "Bu tarihlerde daha uzun konaklama gerekiyor.",
  dolu: "Bu oda az önce doldu, başka bir oda ya da tarih seçin.",
  fiyat: "Fiyat az önce değişti. Güncel fiyatı aşağıda görebilirsiniz.",
  limit: "Bu telefonla bekleyen birden çok rezervasyon var. Değişiklik için tesisi arayın.",
};

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const path = `/r/${encodeURIComponent(g("slug"))}`;
  if (!isDate(g("in")) || !isDate(g("out"))) redirect(path);
  const q = new URLSearchParams({ in: g("in"), out: g("out"), y: g("adults"), k: g("children") });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_booking", {
    p_slug: g("slug"), p_in: g("in"), p_out: g("out"), p_adults: Number(g("adults")) || 0, p_children: Number(g("children")) || 0, p_kind: g("kind"), p_price: Number(g("price")) || 0,
    p_name: g("name"), p_phone: g("phone"), p_arrival: g("arrival"), p_note: g("note"), p_consent: f.get("consent") === "on",
  });
  const r = data as { s: string; token?: string } | null;
  if (!error && r?.s === "ok") redirect(`/d/${r.token}?yeni=1`);
  if (r && !["dolu", "fiyat"].includes(r.s)) q.set("oda", g("room"));
  q.set("hata", error || !r ? "Bir sorun oluştu, tekrar deneyin." : MSG[r.s] ?? "Rezervasyon alınamadı.");
  redirect(`${path}?${q}`);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_inn", { p_slug: slug });
  return { title: data ? `${(data as Pub).name} · Rezervasyon` : "Rezervasyon", robots: { index: false } };
}

const int = (v: string | undefined, d: number, min: number) => (/^\d{1,2}$/.test(v ?? "") ? Math.min(30, Math.max(min, Number(v))) : d);

export default async function Booking({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_inn", { p_slug: slug });
  if (!data) notFound();
  const v = data as Pub, base = `/r/${slug}`;
  const call = v.phone ? <a href={`tel:${v.phone.replace(/[^\d+]/g, "")}`}>{v.phone}</a> : "tesisi";
  const shell = (body: React.ReactNode) => (
    <div className="auth" style={{ maxWidth: 680, margin: "min(8vh,40px) auto" }}>
      <p className="muted" style={{ margin: 0 }}>{KINDS[v.kind]}</p>
      <h1 style={{ fontSize: 34 }}>{v.name}</h1>
      {(v.address || v.phone) && <p className="muted" style={{ marginTop: 4 }}>{v.address}{v.address && v.phone && " · "}{v.phone && call}</p>}
      {v.about && <p style={{ whiteSpace: "pre-line" }}>{v.about}</p>}
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>PansiyonPlan ile hazırlandı · <Link href="/yasal/misafir">Aydınlatma metni</Link></p>
    </div>
  );
  if (!v.active || !v.kinds.length) return shell(<p className="note">Şu an internetten rezervasyon alınmıyor. Lütfen telefonla arayın.</p>);

  const a = isDate(sp.in) ? sp.in : undefined, b = isDate(sp.out) ? sp.out : undefined, adults = int(sp.y, 2, 1), children = int(sp.k, 0, 0), people = adults + children;
  let av: Avail | null = null;
  if (a && b) {
    const { data: d } = await supabase.rpc("public_rooms", { p_slug: slug, p_in: a, p_out: b, p_people: people });
    av = d as Avail | null;
  }
  const rooms = av?.rooms ?? [], picked = rooms.find((_, i) => String(i) === sp.oda);
  const q = (o: Record<string, string>) => base + "?" + new URLSearchParams({ in: a ?? "", out: b ?? "", y: String(adults), k: String(children), ...o });
  const deposit = picked ? Math.round((Number(picked.price) * v.deposit_pct) / 100) : 0;
  const problem = !av || !a || !b ? null : av.problem === "gece" ? `Bu tarihlerde en az ${av.need} gece konaklama alınıyor.` : av.problem === "tarih" ? (b <= a ? "Çıkış tarihi girişten sonra olmalı." : a < v.today ? "Giriş tarihi geçmişte kalmış." : nights(a, b) > 30 ? "30 geceden uzun konaklama için tesisi arayın." : `En fazla ${fdate(addDays(v.today, v.ahead_days))} tarihine kadar online rezervasyon alınıyor.`) : null;

  return shell(
    <>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <form className="grid dates" key={`${a}${b}${people}`} style={{ marginTop: 18 }}>
        <label>Giriş<input type="date" name="in" required min={v.today} max={addDays(v.today, v.ahead_days - 1)} defaultValue={a} /></label>
        <label>Çıkış<input type="date" name="out" required min={addDays(v.today, 1)} max={addDays(v.today, v.ahead_days)} defaultValue={b} /></label>
        <label>Yetişkin<input type="number" name="y" min={1} max={30} required defaultValue={adults} /></label>
        <label>Çocuk<input type="number" name="k" min={0} max={30} defaultValue={children} /></label>
        <button>Boş odaları göster</button>
      </form>
      <p className="muted">Giriş {v.check_in_time}, çıkış {v.check_out_time}.{v.min_nights > 1 && ` En az ${v.min_nights} gece.`}</p>
      {!av && (
        <>
          <h2 style={{ margin: "20px 0 4px", fontSize: 20 }}>Odalarımız</h2>
          <ul className="list">{v.kinds.map((x) => <li key={x.kind + x.capacity}><span><b>{x.kind}</b> <span className="muted">{x.capacity} kişilik{x.info && ` · ${x.info}`}</span></span><span className="muted">gecelik {tl(x.from)}&apos;den</span></li>)}</ul>
        </>
      )}
      {problem && <p className="note warn" style={{ marginTop: 14 }}>{problem}</p>}
      {av && a && b && !problem && (
        <>
          <h2 style={{ margin: "20px 0 8px", fontSize: 20 }}>{stay(a, b)}</h2>
          {rooms.length ? (
            <div className="offers">{rooms.map((x, i) => (
              <Link key={i} scroll={false} href={q({ oda: String(i) })} className={x === picked ? "on" : ""} aria-current={x === picked}>
                <span><b>{x.kind}</b><small>{x.capacity} kişilik{x.info && ` · ${x.info}`}</small>{x.left === 1 && <small>Son oda</small>}</span>
                <span className="p"><b>{tl(x.price)}</b><small>{nights(a, b)} gece toplamı</small></span>
              </Link>
            ))}</div>
          ) : <p className="note">Bu tarihlerde {people} kişinin sığacağı tek boş oda kalmadı. Başka tarih deneyin; kalabalıksanız birden çok oda için {v.phone ? <>arayın: {call}</> : "tesisi arayın"}.</p>}
        </>
      )}
      {picked && a && b && (
        <form action={request} style={{ marginTop: 24 }}>
          <h2 style={{ marginBottom: 8, fontSize: 20 }}>Bilgileriniz</h2>
          <p className="note">
            <b>{picked.kind}, {stay(a, b)}</b> · {adults} yetişkin{children > 0 && `, ${children} çocuk`} · toplam <b>{tl(picked.price)}</b>. Vergiler dahildir.
            {deposit > 0 ? <><br />Odanın kesinleşmesi için {tl(deposit)} kapora (toplamın %{v.deposit_pct}&apos;i) istenir; oda {v.hold_hours} saat sizin için tutulur, ödeme bilgisi sonraki sayfada. Kalan {tl(Number(picked.price) - deposit)} tesiste ödenir.</> : <><br />Ödeme tesiste yapılır.</>}
            <br />{addDays(a, -v.cancel_days) < v.today ? `Girişe ${v.cancel_days} günden az kaldığı için iptal yalnızca telefonla yapılır.` : `${fdate(addDays(a, -v.cancel_days))} akşamına kadar kendiniz iptal edebilirsiniz.`}
          </p>
          {Object.entries({ slug, in: a, out: b, adults, children, kind: picked.kind, price: picked.price, room: sp.oda ?? "" }).map(([k, x]) => <input key={k} type="hidden" name={k} value={x} />)}
          <label>Ad soyad<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
          <label>Telefon<input name="phone" type="tel" required maxLength={30} placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <label>Tahmini varış saatiniz (isteğe bağlı)<input name="arrival" maxLength={60} placeholder="Ör. 18:00" /></label>
          <label>Not (isteğe bağlı)<input name="note" maxLength={300} placeholder="Ör. bebek yatağı" /></label>
          <p className="muted" style={{ fontSize: 13 }}>Kimlik numarası ya da sağlık bilgisi yazmayın. Kimlik bilgisi onaydan sonra kendi sayfanızda istenir.</p>
          <label className="check"><input type="checkbox" name="consent" required /><span><Link href="/yasal/misafir" target="_blank">Aydınlatma metnini</Link> okudum; rezervasyonum için telefon ve WhatsApp ile bana ulaşılmasını kabul ediyorum.</span></label>
          <button style={{ width: "100%" }}>{deposit > 0 ? "Odayı ayırt" : "Rezervasyon yap"}</button>
        </form>
      )}
    </>,
  );
}
