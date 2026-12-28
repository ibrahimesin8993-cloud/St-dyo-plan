import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, SHORT_DAYS, UUID, addDays, dur, fdate, isDate, isTime, months, priceText, weekday, type Kind } from "@/lib/util";

type Svc = { id: string; name: string; pricing: string; price: number; minutes: number; info: string | null; warranty_months: number };
type Pub = {
  name: string; kind: Kind; phone: string | null; about: string | null; active: boolean; today: string; ahead_days: number; work_days: number[]; cancel_hours: number; auto_confirm: boolean; districts: string[]; services: Svc[];
};

const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisiniz.",
  eksik: "Ad soyad, geçerli bir telefon, açık adres ve kısa bir açıklama gerekli.",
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
  const q = new URLSearchParams({ h: g("service"), gun: g("day") });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_job", {
    p_slug: g("slug"), p_service: g("service"), p_day: g("day"), p_time: g("time"), p_price: Number(g("price")) || 0,
    p_name: g("name"), p_phone: g("phone"), p_district: g("district"), p_address: g("address"), p_note: g("note"), p_consent: f.get("consent") === "on",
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
  return { title: data ? `${(data as Pub).name} · Servis ve keşif talebi` : "Servis ve keşif talebi", robots: { index: false } };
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
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>UstaPlan ile hazırlandı · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
    </div>
  );
  if (!v.active || !v.services.length) return shell(<p className="note">Şu an internetten talep alınmıyor. Lütfen telefonla arayın.</p>);

  const s = v.services.find((x) => x.id === sp.h);
  if (!s) {
    return shell(
      <>
        {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
        <h2 style={{ margin: "20px 0 10px", fontSize: 20 }}>Neye ihtiyacınız var?</h2>
        <div className="offers">{v.services.map((x) => (
          <Link key={x.id} href={`${base}?h=${x.id}`}>
            <span><b>{x.name}</b><small>{[x.info, x.warranty_months > 0 && `${months(x.warranty_months)} garanti`].filter(Boolean).join(" · ")}</small></span>
            <span className="p"><b>{priceText(x)}</b><small>yaklaşık {dur(x.minutes)}</small></span>
          </Link>
        ))}</div>
      </>,
    );
  }

  const open = (d: string) => v.work_days.includes(weekday(d) + 1);
  const first = [...Array(v.ahead_days + 1)].map((_, i) => addDays(v.today, i)).find(open) ?? v.today;
  const day = isDate(sp.gun) ? sp.gun : first;
  const { data: d } = await supabase.rpc("public_slots", { p_slug: slug, p_service: s.id, p_day: day });
  const slots = (d ?? []) as string[];
  const q = (o: Record<string, string>) => `${base}?${new URLSearchParams({ h: s.id, gun: day, ...o })}`;
  const time = slots.includes(sp.saat ?? "") ? sp.saat! : null;
  return shell(
    <>
      <p style={{ marginBottom: 6 }}><Link href={base}>← Başka hizmet</Link></p>
      <h2 style={{ fontSize: 22 }}>{s.name}</h2>
      {s.info && <p className="muted" style={{ marginTop: 4 }}>{s.info}</p>}
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <p className="note" style={{ marginTop: 14 }}><b>{priceText(s)}</b>, yaklaşık {dur(s.minutes)}.{s.pricing === "kesif" ? " Usta yerinde bakar, size yazılı teklif gönderir. Onaylamadan iş başlamaz." : s.pricing === "baslayan" ? " Kesin tutar yerinde belli olur, onayınız alınmadan iş yapılmaz." : " Gerekirse malzeme ayrıca fiyatlanır."}</p>
      <form className="grid" key={day} style={{ marginTop: 14 }}>
        <input type="hidden" name="h" value={s.id} />
        <label>Gün<input type="date" name="gun" required min={v.today} max={addDays(v.today, v.ahead_days)} defaultValue={day} /></label>
        <button className="ghost">Saatleri göster</button>
      </form>
      <h2 style={{ margin: "16px 0 4px", fontSize: 18 }}>{fdate(day, true)}, boş saatler</h2>
      {slots.length ? (
        <div className="slots">{slots.map((x) => <Link key={x} href={q({ saat: x })} scroll={false} className={x === time ? "on" : ""} aria-current={x === time}>{x}</Link>)}</div>
      ) : <p className="muted">{open(day) ? "Bu gün için boş usta kalmadı. Başka bir gün deneyin." : `Bu gün çalışılmıyor. Çalışma günleri: ${v.work_days.map((x) => SHORT_DAYS[x - 1]).join(", ")}.`}{v.phone && <> Acilse arayın: {call}</>}</p>}
      {time && (
        <form action={request} style={{ marginTop: 20 }}>
          <h2 style={{ marginBottom: 8, fontSize: 20 }}>Sorun, adres ve iletişim</h2>
          {Object.entries({ slug, service: s.id, day, time, price: s.price }).map(([k, x]) => <input key={k} type="hidden" name={k} value={x} />)}
          <label>Sorun ya da istediğiniz iş<textarea name="note" required minLength={5} maxLength={300} placeholder="Ör. salon kliması soğutmuyor, ekranda E6 yazıyor" /></label>
          <label>Ad soyad<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
          <label>Telefon<input name="phone" type="tel" required maxLength={30} placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <label>İlçe{v.districts.length ? <select name="district" required defaultValue=""><option value="" disabled>Seçin</option>{v.districts.map((d) => <option key={d}>{d}</option>)}</select> : <input name="district" required maxLength={60} />}</label>
          <label>Açık adres<input name="address" required minLength={10} maxLength={300} placeholder="Mahalle, sokak, bina no, kat, daire" autoComplete="street-address" /></label>
          <p className="muted" style={{ fontSize: 13 }}>Kapı kodu ya da sağlık bilgisi yazmayın; giriş bilgisini firma sizden telefonla alır.</p>
          <label className="check"><input type="checkbox" name="consent" required /><span><Link href="/yasal/musteri" target="_blank">Aydınlatma metnini</Link> okudum; bu iş için telefon ve WhatsApp ile bana ulaşılmasını kabul ediyorum.</span></label>
          <button style={{ width: "100%" }}>{fdate(day)} {time} için {v.auto_confirm ? "randevu al" : "talep gönder"}</button>
          <p className="muted" style={{ fontSize: 13 }}>Ödeme iş bitince yapılır. Randevuya {v.cancel_hours} saat kalana kadar kendiniz iptal edebilirsiniz.</p>
        </form>
      )}
    </>,
  );
}
