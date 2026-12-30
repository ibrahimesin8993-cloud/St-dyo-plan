import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SHORT_DAYS, addDays, fdate, fullDate, isDate, isTime, weekday } from "@/lib/util";

type Pub = { name: string; kind: string; phone: string | null; about: string | null; address: string | null; active: boolean; today: string; ahead_days: number; meeting_min: number; work_days: number[]; topics: string[] };
const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisiniz.", eksik: "Ad soyad ve geçerli bir telefon gerekli.", kapali: "Şu an internetten görüşme talebi alınmıyor.", saat: "Gün ve saati yeniden seçin.",
  dolu: "Bu saat az önce doldu, başka bir saat seçin.", limit: "Bu telefonla bekleyen talepleriniz var. Değişiklik için büroyu arayın.",
};
async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim(), path = `/r/${encodeURIComponent(g("slug"))}`;
  if (!isDate(g("day")) || !isTime(g("time"))) redirect(path);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_meeting", { p_slug: g("slug"), p_topic: g("topic"), p_day: g("day"), p_time: g("time"), p_name: g("name"), p_phone: g("phone"), p_consent: f.get("consent") === "on" });
  const r = data as { s: string; token?: string } | null, q = new URLSearchParams({ gun: g("day") });
  if (!error && r?.s === "ok") redirect(`/g/${r.token}?yeni=1`);
  if (r && r.s !== "dolu") q.set("saat", g("time"));
  q.set("hata", error || !r ? "Bir sorun oluştu, tekrar deneyin." : MSG[r.s] ?? "Talep alınamadı.");
  redirect(`${path}?${q}`);
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params, supabase = await createClient(), { data } = await supabase.rpc("public_office", { p_slug: slug });
  return { title: data ? `${(data as Pub).name} · Görüşme talebi` : "Görüşme talebi", robots: { index: false } };
}
export default async function GorusmeAl({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params, sp = await searchParams, supabase = await createClient();
  const { data } = await supabase.rpc("public_office", { p_slug: slug });
  if (!data) notFound();
  const v = data as Pub, base = `/r/${slug}`, call = v.phone && <a href={`tel:${v.phone.replace(/[^\d+]/g, "")}`}>{v.phone}</a>;
  const shell = (body: React.ReactNode) => (
    <div className="auth client">
      <p className="muted" style={{ margin: 0 }}>Görüşme talebi</p>
      <h1>{v.name}</h1>
      <p className="muted" style={{ marginTop: 4 }}>{call}{call && v.address && " · "}{v.address}</p>
      {v.about && <p style={{ whiteSpace: "pre-line" }}>{v.about}</p>}
      {body}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>BüroPlan ile hazırlandı · <Link href="/yasal/muvekkil">Aydınlatma metni</Link></p>
    </div>
  );
  if (!v.active) return shell(<p className="note">Şu an internetten görüşme talebi alınmıyor. Lütfen telefonla arayın.</p>);
  // İlk boş gün: en fazla 14 gün aranır
  const load = async (d: string) => ((await supabase.rpc("public_slots", { p_slug: slug, p_day: d })).data ?? []) as string[], open = (d: string) => v.work_days.includes(weekday(d) + 1), end = addDays(v.today, v.ahead_days);
  let day = isDate(sp.gun) ? sp.gun : v.today, slots = await load(day);
  if (!isDate(sp.gun)) for (let i = 1; !slots.length && i <= Math.min(14, v.ahead_days); i++) { const d = addDays(v.today, i); if (open(d)) { day = d; slots = await load(d); } }
  const time = slots.includes(sp.saat ?? "") ? sp.saat! : null, from = day > v.today ? (addDays(day, -3) > v.today ? addDays(day, -3) : v.today) : v.today, strip = [...Array(12)].map((_, i) => addDays(from, i)).filter((d) => open(d) && d <= end).slice(0, 7);
  return shell(
    <>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <h2 style={{ margin: "18px 0 6px", fontSize: 19 }}>Gün seçin</h2>
      <div className="slots">{strip.map((d) => <Link key={d} href={`${base}?gun=${d}`} scroll={false} className={d === day ? "on" : ""} aria-current={d === day} style={{ flexDirection: "column", padding: "6px 10px", lineHeight: 1.25 }}><small>{SHORT_DAYS[weekday(d)]}</small>{fdate(d)}</Link>)}</div>
      <form className="grid" key={day}><label>Başka gün<input type="date" name="gun" required min={v.today} max={end} defaultValue={day} /></label><button className="ghost">Saatleri göster</button></form>
      <h2 style={{ margin: "18px 0 4px", fontSize: 19 }}>{fullDate(day)}</h2>
      {slots.length ? <div className="slots">{slots.map((x) => <Link key={x} href={`${base}?gun=${day}&saat=${x}`} scroll={false} className={x === time ? "on" : ""} aria-current={x === time}>{x}</Link>)}</div> : <p className="note warn">Bu gün boş saat yok. Başka bir gün deneyin.{call && <> Sormak için: {call}</>}</p>}
      {time && (
        <form action={request} style={{ marginTop: 20 }}>
          <h2 style={{ marginBottom: 8, fontSize: 19 }}>Bilgileriniz</h2>
          <input type="hidden" name="slug" value={slug} /><input type="hidden" name="day" value={day} /><input type="hidden" name="time" value={time} />
          {v.topics.length > 0 && <label>Konu<select name="topic">{v.topics.map((x) => <option key={x}>{x}</option>)}</select></label>}
          <label>Ad soyad<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
          <label>Telefon<input name="phone" type="tel" required maxLength={30} placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
          <p className="muted" style={{ fontSize: 13 }}>Olayın ayrıntısını burada sormuyoruz, görüşmede anlatırsınız.</p>
          <label className="check"><input type="checkbox" name="consent" required /><span><Link href="/yasal/muvekkil" target="_blank">Aydınlatma metnini</Link> okudum; bu görüşme için telefon ve WhatsApp ile bana ulaşılmasını kabul ediyorum.</span></label>
          <button style={{ width: "100%" }}>{fdate(day)} {time} için talep gönder</button>
          <p className="muted" style={{ fontSize: 13 }}>Görüşme {v.meeting_min} dakikadır. Büro onaylayınca kesinleşir.</p>
        </form>
      )}
    </>,
  );
}
