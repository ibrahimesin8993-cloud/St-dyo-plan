import Link from "next/link";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KIND, LISTING, OFFER, authLeft, fdate, place, priceOf, specs, when } from "@/lib/util";

type Offer = { id: string; status: string; no: number; title: string; kind: string; type: string; city: string; district: string; neighborhood: string | null; rooms: string | null; m2: number | null; price: number; link: string | null; open: boolean };
type Pub = {
  name: string; office: string; office_phone: string | null; license_no: string | null; agent: string | null; agent_phone: string | null;
  viewings: { starts_at: string; status: string; title: string; district: string; neighborhood: string | null; agent: string | null }[];
  offers: Offer[];
  owned: { no: number; title: string; kind: string; price: number; status: string; auth_end: string | null; sent: number; planned: number; done: number; liked: number }[];
};
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const metadata = { title: "Sana özel sayfa", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

async function answer(f: FormData) {
  "use server";
  const token = String(f.get("token") ?? ""), id = String(f.get("id") ?? "");
  if (!UUID.test(token) || !UUID.test(id)) return;
  const supabase = await createClient();
  await supabase.rpc("answer_offer", { p_token: token, p_offer: id, p_answer: String(f.get("answer") ?? "") });
  revalidatePath(`/t/${token}`);
}

/** Müşterinin sayfası: giriş istemez, bağlantı tahmin edilemez ve ofis tarafından yenilenebilir. */
export default async function MusteriSayfasi({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_customer", { p_token: token });
  if (!data) notFound();
  const c = data as Pub, phone = c.agent_phone ?? c.office_phone;
  const Answer = ({ id, a, label, cls }: { id: string; a: string; label: string; cls: string }) => (
    <form action={answer} className="inline"><input type="hidden" name="token" value={token} /><input type="hidden" name="id" value={id} /><input type="hidden" name="answer" value={a} /><button className={cls}>{label}</button></form>
  );
  return (
    <div className="auth" style={{ maxWidth: 680, margin: "4vh auto" }}>
      <p className="muted" style={{ margin: 0 }}>{c.office}{c.license_no && ` · Yetki belgesi no: ${c.license_no}`}</p>
      <h1>Merhaba {c.name.split(" ")[0]}</h1>
      <p className="muted">{c.agent ? `Danışmanın: ${c.agent}` : "Sorun için ofisi arayabilirsin"}{phone && <> · <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`}>{phone}</a></>}</p>
      {c.viewings.length > 0 && <div className="note" style={{ fontSize: 16 }}>
        <b>Yer görme randevuların</b>
        {c.viewings.map((v, i) => <div key={i} style={{ marginTop: 6 }}>{when(v.starts_at)} · {v.title}, {place(v)}{v.agent && ` · ${v.agent}`}{v.status === "talep" && " (ofisin onayını bekliyor)"}</div>)}
      </div>}
      {c.owned.length > 0 && <>
        <h3 style={{ margin: "20px 0 0" }}>Taşınmazının durumu</h3>
        {c.owned.map((l) => {
          const left = authLeft(l.auth_end);
          return (
            <div key={l.no} className="ann">
              <b>{l.title}</b> <span className={`tag ${LISTING[l.status][1]}`}>{LISTING[l.status][0]}</span>
              <div className="muted">{KIND[l.kind]} · {priceOf(l)}</div>
              <div className="facts">
                <div><span>Gönderilen müşteri</span>{l.sent}</div><div><span>Gezen</span>{l.done}</div><div><span>Beğenen ya da düşünen</span>{l.liked}</div><div><span>Planlı gösterim</span>{l.planned}</div>
              </div>
              {l.status === "aktif" && left !== null && left <= 15 && <p className="err" style={{ margin: 0 }}>{left < 0 ? "Verdiğin ilan yetkisi doldu." : `Verdiğin ilan yetkisi ${fdate(l.auth_end)} tarihinde doluyor.`} İlanın yayında kalması için ofisle görüş.</p>}
            </div>
          );
        })}
      </>}
      {(c.offers.length > 0 || !c.owned.length) && <h3 style={{ margin: "20px 0 0" }}>Senin için seçilenler</h3>}
      {c.offers.map((o) => (
        <div key={o.id} className="ann">
          <b>{o.title}</b> {o.status !== "gonderildi" && o.open && <span className={`tag ${OFFER[o.status][1]}`}>{o.status === "istiyor" ? "Görmek istiyorsun" : "İlgilenmiyorsun"}</span>}
          <div className="muted">{KIND[o.kind]} · {place(o)}, {o.city} · {specs(o)}</div>
          <div style={{ font: "700 20px var(--font-head), sans-serif", margin: "4px 0 8px" }}>{priceOf(o)}</div>
          {!o.open ? <span className="tag">Artık yayında değil</span> : <div className="btns">
            {o.status !== "istiyor" && <Answer id={o.id} a="istiyor" label="Görmek istiyorum" cls="" />}
            {o.status !== "ilgilenmedi" && <Answer id={o.id} a="ilgilenmedi" label="Bana göre değil" cls="ghost" />}
            {o.link && <a className="btn ghost" href={o.link} target="_blank" rel="noopener noreferrer">Fotoğraflar</a>}
          </div>}
        </div>
      ))}
      {!c.offers.length && !c.owned.length && <p className="muted">Henüz bir şey gönderilmedi. Uygun yer çıkınca burada göreceksin.</p>}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>Bu sayfa sana özeldir, bağlantıyı paylaşma. · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
    </div>
  );
}
