import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, SHORT_DAYS, UUID, addDays, dur, fdate, fullDate, isDate, isTime, tl, weekday, type Kind } from "@/lib/util";

type Pk = { id: string; name: string; price: number; deposit: number; minutes: number; people: number; needs_room: boolean; includes: string[]; info: string | null; select_limit: number; delivery_days: number };
type Pub = { name: string; kind: Kind; phone: string | null; about: string | null; active: boolean; today: string; ahead_days: number; work_days: number[]; hold_hours: number; packages: Pk[] };

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisiniz.",
  eksik: "Ad soyad ve geçerli bir telefon gerekli.",
  yer: "Çekimin nerede olacağını yazın. Belli değilse ilçeyi yazmanız yeterli.",
  kapali: "Bu paket için şu an internetten gün alınamıyor.",
  saat: "Gün ve saati yeniden seçin.",
  dolu: "Bu saat az önce doldu, başka bir saat ya da gün seçin.",
  fiyat: "Paketin fiyatı az önce değişti. Güncel fiyatı aşağıda görebilirsiniz.",
  limit: "Bu telefonla bekleyen talepleriniz var. Değişiklik için stüdyoyu arayın.",
};

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const path = `/r/${encodeURIComponent(g("slug"))}`;
  if (!UUID.test(g("package")) || !isDate(g("day")) || !isTime(g("time"))) redirect(path);
  const q = new URLSearchParams({ p: g("package"), gun: g("day") });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_shoot", {
    p_slug: g("slug"), p_package: g("package"), p_day: g("day"), p_time: g("time"), p_price: Number(g("price")) || 0,
    p_name: g("name"), p_partner: g("partner"), p_phone: g("phone"), p_place: g("place"), p_note: g("note"), p_consent: f.get("consent") === "on",
  });
  const r = data as { s: string; token?: string } | null;
  if (!error && r?.s === "ok") redirect(`/d/${r.token}?yeni=1`);
  if (r && r.s !== "dolu") q.set("saat", g("time"));
  q.set("hata", error || !r ? "Bir sorun oluştu, tekrar deneyin." : MSG[r.s] ?? "Talep alınamadı.");
  redirect(`${path}?${q}`);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_studio", { p_slug: slug });
  return { title: data ? `${(data as Pub).name} · Paketler ve boş günler` : "Paketler ve boş günler", robots: { index: false } };
}

export default async function GunAl({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params, sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_studio", { p_slug: slug });
  if (!data) notFound();
  const v = data as Pub, base = `/r/${slug}`;
  const call = v.phone ? <a href={`tel:${v.phone.replace(/[^\d+]/g, "")}`}>{v.phone}</a> : "stüdyoyu";
  const shell = (body: React.ReactNode) => (
    <div className="auth client" style={{ maxWidth: 680 }}>
      <p className="muted" style={{ margin: 0 }}>{KINDS[v.kind]}</p>
      <h1>{v.name}</h1>
      {v.phone && <p className="muted" style={{ marginTop: 4 }}>{call}</p>}
      {v.about && <p style={{ whiteSpace: "pre-line" }}>{v.about}</p>}
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>FotoPlan ile hazırlandı · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
    </div>
  );
  if (!v.active || !v.packages.length) return shell(<p className="note">Şu an internetten gün alınamıyor. Lütfen telefonla arayın.</p>);

  const k = v.packages.find((x) => x.id === sp.p);
  if (!k) {
    return shell(
      <>
        {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
        <h2 style={{ margin: "20px 0 10px", fontSize: 20 }}>Hangi çekim?</h2>
        <div className="offers">{v.packages.map((x) => (
          <Link key={x.id} href={`${base}?p=${x.id}`}>
            <span><b>{x.name}</b><small>{x.info}</small><small>{x.includes.join(", ")}</small></span>
            <span className="p"><b>{tl(x.price)}</b><small>{dur(x.minutes)}</small></span>
          </Link>
        ))}</div>
      </>,
    );
  }

  const open = (d: string) => v.work_days.includes(weekday(d) + 1);
  const first = [...Array(Math.min(60, v.ahead_days) + 1)].map((_, i) => addDays(v.today, i)).find((d) => open(d) && d > v.today) ?? v.today;
  const day = isDate(sp.gun) ? sp.gun : first;
  const { data: d } = await supabase.rpc("public_slots", { p_slug: slug, p_package: k.id, p_day: day });
  const slots = (d ?? []) as string[], q = (o: Record<string, string>) => `${base}?${new URLSearchParams({ p: k.id, gun: day, ...o })}`, time = slots.includes(sp.saat ?? "") ? sp.saat! : null;
  return shell(
    <>
      <p style={{ marginBottom: 6 }}><Link href={base}>← Bütün paketler</Link></p>
      <h2 style={{ fontSize: 23 }}>{k.name} <span className="muted">{tl(k.price)}</span></h2>
      {k.info && <p className="muted" style={{ marginTop: 4 }}>{k.info}</p>}
      {k.includes.length > 0 && <ul className="incl">{k.includes.map((i) => <li key={i}>{i}</li>)}</ul>}
      <p className="muted">{dur(k.minutes)}, {k.people} kişilik ekip{k.needs_room && ", stüdyoda"}. {k.select_limit > 0 ? `${k.select_limit} fotoğraf seçersiniz, seçiminizden sonra ${k.delivery_days} günde teslim.` : `${k.delivery_days} günde teslim.`}</p>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <form className="grid" key={day} style={{ marginTop: 14 }}>
        <input type="hidden" name="p" value={k.id} />
        <label>Çekim günü<input type="date" name="gun" required min={v.today} max={addDays(v.today, v.ahead_days)} defaultValue={day} /></label>
        <button className="ghost">Bu gün boş mu?</button>
      </form>
      <h2 style={{ margin: "16px 0 4px", fontSize: 18 }}>{fullDate(day)}{slots.length > 0 && ", başlangıç saati seçin"}</h2>
      {slots.length ? (
        <div className="slots">{slots.map((x) => <Link key={x} href={q({ saat: x })} scroll={false} className={x === time ? "on" : ""} aria-current={x === time}>{x}</Link>)}</div>
      ) : <p className="note warn">{open(day) ? "Bu gün dolu. Başka bir gün deneyin." : `Bu gün çekim yapılmıyor. Çalışma günleri: ${v.work_days.map((x) => SHORT_DAYS[x - 1]).join(", ")}.`}{v.phone && <> Sormak için: {call}</>}</p>}
      {time && (
        <form action={request} style={{ marginTop: 20 }}>
          <h2 style={{ marginBottom: 8, fontSize: 20 }}>Bilgileriniz</h2>
          {Object.entries({ slug, package: k.id, day, time, price: k.price }).map(([n, x]) => <input key={n} type="hidden" name={n} value={x} />)}
          <label>Ad soyad<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
          {v.kind === "dugun" && <label>Eşinizin / nişanlınızın adı (isteğe bağlı)<input name="partner" maxLength={100} autoComplete="off" /></label>}
          <label>Telefon<input name="phone" type="tel" required maxLength={30} placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          {!k.needs_room && <label>Çekim nerede?<input name="place" required minLength={3} maxLength={300} placeholder="Mekân adı ve ilçe" /></label>}
          <label>Notunuz (isteğe bağlı)<textarea name="note" maxLength={500} placeholder="Ör. gün batımında dış çekim de istiyoruz" /></label>
          <p className="muted" style={{ fontSize: 13 }}>Sağlık bilgisi gibi özel bilgileri yazmayın.</p>
          <label className="check"><input type="checkbox" name="consent" required /><span><Link href="/yasal/musteri" target="_blank">Aydınlatma metnini</Link> okudum; bu çekim için telefon ve WhatsApp ile bana ulaşılmasını kabul ediyorum.</span></label>
          <button style={{ width: "100%" }}>{fdate(day)} {time} için günümü ayır</button>
          <p className="muted" style={{ fontSize: 13 }}>{Number(k.deposit) > 0 ? `Gün sizin için ${v.hold_hours} saat tutulur. ${tl(k.deposit)} kapora ulaşınca kesinleşir.` : `Gün sizin için ${v.hold_hours} saat tutulur, stüdyo onaylayınca kesinleşir.`}</p>
        </form>
      )}
    </>,
  );
}
