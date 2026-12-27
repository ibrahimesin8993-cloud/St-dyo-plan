import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, SHORT_DAYS, UNIT, UUID, addDays, amount, dur, fdate, isDate, isTime, tl, weekday, type Kind } from "@/lib/util";

type Svc = { id: string; name: string; unit: string; price: number; min_price: number; minutes: number; info: string | null };
type Pub = {
  name: string; kind: Kind; phone: string | null; about: string | null; active: boolean; today: string; ahead_days: number; work_days: number[]; cancel_hours: number; auto_confirm: boolean; districts: string[]; services: Svc[];
};
type Slots = { price: number; minutes: number; slots: string[] };

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisiniz.",
  eksik: "Ad soyad, geçerli bir telefon ve açık adres gerekli.",
  kapali: "Bu hizmet için şu an online talep alınmıyor.",
  saat: "Gün ve saati yeniden seçin.",
  ilce: "Seçtiğiniz ilçeye hizmet verilmiyor.",
  dolu: "Bu saat az önce doldu, başka bir saat seçin.",
  fiyat: "Fiyat az önce değişti. Güncel fiyatı aşağıda görebilirsiniz.",
  limit: "Bu telefonla bekleyen birden çok talep var. Değişiklik için firmayı arayın.",
};

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const path = `/r/${encodeURIComponent(g("slug"))}`;
  if (!UUID.test(g("service")) || !isDate(g("day")) || !isTime(g("time"))) redirect(path);
  const q = new URLSearchParams({ h: g("service"), n: g("qty"), gun: g("day") });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_job", {
    p_slug: g("slug"), p_service: g("service"), p_qty: Number(g("qty")) || 1, p_day: g("day"), p_time: g("time"), p_price: Number(g("price")) || 0,
    p_name: g("name"), p_phone: g("phone"), p_district: g("district"), p_address: g("address"), p_size: g("size"), p_note: g("note"), p_consent: f.get("consent") === "on",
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
  const { data } = await supabase.rpc("public_firm", { p_slug: slug });
  return { title: data ? `${(data as Pub).name} · Temizlik randevusu` : "Temizlik randevusu", robots: { index: false } };
}

export default async function Talep({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_firm", { p_slug: slug });
  if (!data) notFound();
  const v = data as Pub, base = `/r/${slug}`;
  const call = v.phone ? <a href={`tel:${v.phone.replace(/[^\d+]/g, "")}`}>{v.phone}</a> : "firmayı";
  const shell = (body: React.ReactNode) => (
    <div className="auth" style={{ maxWidth: 680, margin: "min(8vh,40px) auto" }}>
      <p className="muted" style={{ margin: 0 }}>{KINDS[v.kind]}</p>
      <h1 style={{ fontSize: 34 }}>{v.name}</h1>
      {v.phone && <p className="muted" style={{ marginTop: 4 }}>{call}</p>}
      {v.about && <p style={{ whiteSpace: "pre-line" }}>{v.about}</p>}
      {v.districts.length > 0 && <p className="muted">Hizmet bölgesi: {v.districts.join(", ")}</p>}
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>TemizlikPlan ile hazırlandı · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
    </div>
  );
  if (!v.active || !v.services.length) return shell(<p className="note">Şu an internetten talep alınmıyor. Lütfen telefonla arayın.</p>);

  const s = v.services.find((x) => x.id === sp.h), per = !!s && s.unit !== "is";
  if (!s) {
    return shell(
      <>
        {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
        <h2 style={{ margin: "20px 0 10px", fontSize: 20 }}>Hangi hizmeti istiyorsunuz?</h2>
        <div className="offers">{v.services.map((x) => (
          <Link key={x.id} href={`${base}?h=${x.id}`}>
            <span><b>{x.name}</b><small>{[x.info, x.unit === "is" && `yaklaşık ${dur(x.minutes)}`].filter(Boolean).join(" · ")}</small></span>
            <span className="p"><b>{tl(x.price)}</b><small>{x.unit === "is" ? "toplam" : `1 ${UNIT[x.unit]}, en az ${tl(x.min_price)}`}</small></span>
          </Link>
        ))}</div>
      </>,
    );
  }

  const qty = per ? (/^\d{1,4}$/.test(sp.n ?? "") && Number(sp.n) >= 1 ? Math.min(5000, Number(sp.n)) : null) : 1;
  const open = (d: string) => v.work_days.includes(weekday(d) + 1);
  const first = [...Array(v.ahead_days + 1)].map((_, i) => addDays(v.today, i)).find((d, i) => i > 0 && open(d)) ?? v.today;
  const day = isDate(sp.gun) ? sp.gun : first;
  let av: Slots | null = null;
  if (qty) {
    const { data: d } = await supabase.rpc("public_slots", { p_slug: slug, p_service: s.id, p_qty: qty, p_day: day });
    av = d as Slots | null;
  }
  const q = (o: Record<string, string>) => `${base}?${new URLSearchParams({ h: s.id, ...(per && qty ? { n: String(qty) } : {}), gun: day, ...o })}`;
  const time = av?.slots.includes(sp.saat ?? "") ? sp.saat! : null;
  return shell(
    <>
      <p style={{ marginBottom: 6 }}><Link href={base}>← Başka hizmet</Link></p>
      <h2 style={{ fontSize: 22 }}>{s.name}</h2>
      {s.info && <p className="muted" style={{ marginTop: 4 }}>{s.info}</p>}
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <form className="grid" key={`${qty}${day}`} style={{ marginTop: 14 }}>
        <input type="hidden" name="h" value={s.id} />
        {per && <label>Kaç {UNIT[s.unit]}?<input type="number" name="n" min={1} max={5000} required defaultValue={qty ?? undefined} placeholder={s.unit === "m2" ? "120" : "2"} /></label>}
        <label>Gün<input type="date" name="gun" required min={v.today} max={addDays(v.today, v.ahead_days)} defaultValue={day} /></label>
        <button>{qty ? "Saatleri göster" : "Fiyatı ve saatleri göster"}</button>
      </form>
      {av && qty && (
        <>
          <p className="note" style={{ marginTop: 14 }}>{per ? `${amount(qty, s.unit)} için toplam` : "Toplam"} <b>{tl(av.price)}</b>, yaklaşık {dur(av.minutes)} sürer.</p>
          <h2 style={{ margin: "16px 0 4px", fontSize: 18 }}>{fdate(day, true)}, boş başlangıç saatleri</h2>
          {av.slots.length ? (
            <div className="slots">{av.slots.map((x) => <Link key={x} href={q({ saat: x })} scroll={false} className={x === time ? "on" : ""} aria-current={x === time}>{x}</Link>)}</div>
          ) : <p className="muted">{open(day) ? "Bu gün için boş ekip kalmadı. Başka bir gün deneyin." : `Bu gün çalışılmıyor. Çalışma günleri: ${v.work_days.map((d) => SHORT_DAYS[d - 1]).join(", ")}.`}{v.phone && <> Acilse arayın: {call}</>}</p>}
        </>
      )}
      {av && qty && time && (
        <form action={request} style={{ marginTop: 20 }}>
          <h2 style={{ marginBottom: 8, fontSize: 20 }}>Adres ve iletişim</h2>
          {Object.entries({ slug, service: s.id, qty, day, time, price: av.price }).map(([k, x]) => <input key={k} type="hidden" name={k} value={x} />)}
          <label>Ad soyad<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
          <label>Telefon<input name="phone" type="tel" required maxLength={30} placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <label>İlçe{v.districts.length ? <select name="district" required defaultValue=""><option value="" disabled>Seçin</option>{v.districts.map((d) => <option key={d}>{d}</option>)}</select> : <input name="district" required maxLength={60} />}</label>
          <label>Açık adres<input name="address" required minLength={10} maxLength={300} placeholder="Mahalle, sokak, bina no, kat, daire" autoComplete="street-address" /></label>
          <label>Evin ya da ofisin büyüklüğü (isteğe bağlı)<input name="size" maxLength={100} placeholder="Ör. 3+1, 2 banyo, balkon" /></label>
          <label>Not (isteğe bağlı)<input name="note" maxLength={300} placeholder="Ör. evde kedi var" /></label>
          <p className="muted" style={{ fontSize: 13 }}>Kapı kodunu ya da sağlık bilgisi yazmayın; giriş bilgisini firma sizden telefonla alır.</p>
          <label className="check"><input type="checkbox" name="consent" required /><span><Link href="/yasal/musteri" target="_blank">Aydınlatma metnini</Link> okudum; bu iş için telefon ve WhatsApp ile bana ulaşılmasını kabul ediyorum.</span></label>
          <button style={{ width: "100%" }}>{fdate(day)} {time} için {v.auto_confirm ? "randevu al" : "talep gönder"}</button>
          <p className="muted" style={{ fontSize: 13 }}>Ödeme iş bitince yapılır. İşe {v.cancel_hours} saat kalana kadar kendiniz iptal edebilirsiniz.</p>
        </form>
      )}
    </>,
  );
}
