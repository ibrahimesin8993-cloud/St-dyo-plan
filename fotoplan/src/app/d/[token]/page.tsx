import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { STAGES, UUID, fullDate, localDate, mapLink, span, stamp, tl, ydate } from "@/lib/util";
import { Steps } from "../../app/parts";
import SelectionForm from "./SelectionForm";

export const metadata: Metadata = { title: "Çekiminiz", robots: { index: false }, referrer: "no-referrer" };

type Pub = {
  studio: string; phone: string | null; slug: string | null; active: boolean; title: string; starts_at: string; minutes: number; place: string | null; status: string; cancelled_by: string | null; hold_until: string | null; price: number; discount: number; deposit: number; total: number; paid: number;
  payment_note: string | null; includes: string[]; items: { name: string; qty: number; price: number }[]; team: { name: string; job: string | null }[]; terms: string | null; terms_key: string; agreed_at: string | null; agreed_name: string | null; agreed_total: number | null;
  stage: string; has_print: boolean; delivery_days: number; due_on: string | null; gallery_url: string | null; delivery_url: string | null; select_limit: number; extra_price: number; selected: string[]; selected_note: string | null; selected_at: string | null; share_ok: boolean | null; share_at: string | null; rating: number | null;
};

async function run(f: FormData, fn: string, args: Record<string, unknown>, done: string, msgs: Record<string, string>, anchor: string) {
  const token = String(f.get("token") ?? "");
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, { p_token: token, ...args });
  const bad = error || data !== "ok";
  redirect(`/d/${token}?${bad ? "hata" : "tamam"}=${encodeURIComponent(bad ? msgs[data as string] ?? "Bir sorun oluştu. Sayfayı yenileyip tekrar deneyin." : done)}&yer=${anchor}`);
}
async function agree(f: FormData) {
  "use server";
  await run(f, "agree_shoot", { p_total: Number(f.get("total")) || 0, p_key: String(f.get("key") ?? ""), p_name: String(f.get("name") ?? "") }, "Sözleşmeyi onayladınız.", { eksik: "Adınızı soyadınızı yazın.", degisti: "Tutar ya da sözleşme az önce güncellendi. Yeni halini okuyup tekrar onaylayın." }, "sozlesme");
}
async function cancel(f: FormData) {
  "use server";
  await run(f, "cancel_shoot", {}, "Talebiniz geri çekildi.", { gecersiz: "Bu talep artık buradan geri çekilemiyor, stüdyoyu arayın." }, "ust");
}
async function select(f: FormData) {
  "use server";
  await run(f, "send_selection", { p_list: String(f.get("list") ?? ""), p_extra: Number(f.get("extra")) || 0, p_note: String(f.get("note") ?? "") }, "Seçiminiz stüdyoya ulaştı.", { eksik: "En az bir fotoğraf numarası yazın.", cok: "Hakkınızdan fazla fotoğraf yazdınız.", degisti: "Ek fotoğraf ücreti az önce değişti. Güncel tutarı görüp tekrar gönderin.", gecersiz: "Seçim şu an kapalı, stüdyoyu arayın." }, "secim");
}
async function share(f: FormData) {
  "use server";
  const ok = f.get("ok") === "1";
  await run(f, "set_share", { p_ok: ok }, ok ? "İzniniz kaydedildi. İstediğiniz zaman geri alabilirsiniz." : "Kaydedildi. Fotoğraflarınız paylaşılmayacak.", {}, "izin");
}
async function rate(f: FormData) {
  "use server";
  await run(f, "rate_shoot", { p_rating: Number(f.get("rating")) || 0, p_note: String(f.get("note") ?? "") }, "Teşekkür ederiz, puanınız stüdyoya iletildi.", { eksik: "Önce yıldız seçin." }, "puan");
}

const TITLE: Record<string, string> = { talep: "Gününüz ayrıldı", planli: "Çekiminiz kesinleşti", iptal: "Çekim iptal edildi", suresi: "Ayrılan sürenin sonuna gelindi" };

export default async function MusteriSayfasi({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { token } = await params, sp = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_shoot", { p_token: token });
  if (!data) notFound();
  const x = data as Pub, shot = x.status === "cekildi", live = ["talep", "planli", "cekildi"].includes(x.status), total = Number(x.total), left = Math.max(0, total - Number(x.paid)), dep = Math.max(0, Number(x.deposit) - Number(x.paid));
  const agreed = !!x.agreed_at && Number(x.agreed_total) === total, call = x.phone && `tel:${x.phone.replace(/[^\d+]/g, "")}`;
  const flash = (at: string) => (sp.yer ?? "ust") === at && (sp.hata ? <p className="err" role="alert">{sp.hata}</p> : sp.tamam && <p className="note" role="status">{sp.tamam}</p>);
  const hidden = <input type="hidden" name="token" value={token} />;
  return (
    <div className="auth client">
      <p className="muted" style={{ margin: 0 }}>{x.studio}</p>
      <h1>{shot ? STAGES[x.stage].client : TITLE[x.status]}</h1>
      {flash("ust")}
      <p style={{ fontSize: 19, margin: "12px 0 2px", textDecoration: live ? undefined : "line-through" }}><b>{fullDate(localDate(x.starts_at))}, {span(x.starts_at, x.minutes)}</b></p>
      <p style={{ margin: 0 }}>{x.title}{x.place && <> · <a href={mapLink(x.place)} target="_blank" rel="noopener noreferrer">{x.place}</a></>}</p>
      {x.team.length > 0 && <p className="muted" style={{ margin: "4px 0 0" }}>Ekibiniz: {x.team.map((t) => [t.name, t.job?.toLocaleLowerCase("tr")].filter(Boolean).join(", ")).join(" · ")}</p>}
      {x.status === "talep" && (
        <div className="note" style={{ marginTop: 14 }}>
          <p style={{ margin: 0 }}>{dep > 0 ? <>Günün kesinleşmesi için <b>{tl(dep)}</b> kapora bekleniyor{x.hold_until && <>, son zaman <b>{stamp(x.hold_until)}</b></>}.</> : "Stüdyo onaylayınca gününüz kesinleşecek."}</p>
          {dep > 0 && x.payment_note && <p style={{ margin: "8px 0 0", whiteSpace: "pre-line" }}>{x.payment_note}</p>}
        </div>
      )}
      {x.status === "suresi" && <p className="note warn" style={{ marginTop: 14 }}>Kapora süresinde ulaşmadığı için gün artık ayrılmış değil. Hâlâ istiyorsanız stüdyoyu arayın.</p>}
      {x.status === "iptal" && x.cancelled_by === "sure" && <p className="note warn" style={{ marginTop: 14 }}>Kapora süresinde ulaşmadığı için gün boşaldı. Hâlâ istiyorsanız stüdyoyu arayın.</p>}
      {shot && <><Steps x={x} />{x.stage !== "teslim" && <p className="muted" style={{ margin: 0 }}>{x.due_on ? <>Teslim tarihi: <b>{ydate(x.due_on)}</b></> : x.stage === "secim" ? `Seçiminizi gönderdikten sonra ${x.delivery_days} gün içinde teslim edilir.` : `Seçim için bağlantı hazırlanıyor. Teslim, seçiminizden sonra ${x.delivery_days} gün sürer.`}</p>}</>}
      {["hazir", "teslim"].includes(x.stage) && x.delivery_url && <p><a className="btn" style={{ width: "100%" }} href={x.delivery_url} target="_blank" rel="noopener noreferrer">Fotoğraflarınızı açın</a></p>}

      {flash("secim")}
      {x.stage === "secim" && x.gallery_url && (
        <section id="secim">
          <h2>{x.select_limit} fotoğraf seçin</h2>
          <p><a className="btn ghost" href={x.gallery_url} target="_blank" rel="noopener noreferrer">Bütün fotoğrafları aç</a></p>
          {x.active ? <SelectionForm token={token} limit={x.select_limit} extra={Number(x.extra_price)} first={x.selected} note={x.selected_note} action={select} /> : <p className="note warn">Seçim şu an kapalı, stüdyoyu arayın.</p>}
        </section>
      )}
      {x.selected_at && x.selected.length > 0 && <details className="line"><summary className="more">Seçtiğiniz {x.selected.length} fotoğraf</summary><p style={{ overflowWrap: "anywhere" }}>{x.selected.join(", ")}</p>{x.selected_note && <p className="muted">“{x.selected_note}”</p>}</details>}

      {live && (
        <section>
          <h2>Paketiniz</h2>
          {x.includes.length > 0 && <ul className="incl">{x.includes.map((i) => <li key={i}>{i}</li>)}</ul>}
          <ul className="list">
            <li><span>{x.title}</span><span>{tl(x.price)}</span></li>
            {x.items.map((i, n) => <li key={n}><span>{i.name} {Number(i.qty) !== 1 && <span className="muted">{Number(i.qty).toLocaleString("tr-TR")} adet</span>}</span><span>{tl(Number(i.qty) * Number(i.price))}</span></li>)}
            {Number(x.discount) > 0 && <li><span>İndirim</span><span>−{tl(x.discount)}</span></li>}
            {(x.items.length > 0 || Number(x.discount) > 0) && <li><b>Toplam</b><b>{tl(total)}</b></li>}
            {Number(x.paid) > 0 && <li><span>Ödenen</span><span>{tl(x.paid)}</span></li>}
            <li className="sum"><span>{left > 0 ? "Kalan" : "Ödeme tamam"}</span><b>{tl(left)}</b></li>
          </ul>
          {left > 0 && x.status !== "talep" && x.payment_note && <p className="note" style={{ whiteSpace: "pre-line", marginTop: 12 }}>{x.payment_note}</p>}
        </section>
      )}

      {live && (x.terms || agreed) && (
        <section id="sozlesme">
          <h2>Çekim sözleşmesi</h2>
          {flash("sozlesme")}
          {agreed ? <p style={{ margin: 0 }}><span className="tag g">Onaylandı</span> {x.agreed_name}, {stamp(x.agreed_at!)}, {tl(x.agreed_total)}</p> : x.agreed_at && <p className="note warn">Onayınızdan sonra tutar {tl(x.agreed_total)} yerine {tl(total)} oldu. Kabul ediyorsanız yeniden onaylayın.</p>}
          {x.terms && <details className="line" open={!agreed && !shot}><summary className="more">Sözleşme metni</summary><div className="terms">{x.terms}</div></details>}
          {!agreed && x.active && (
            <form action={agree} style={{ marginTop: 10 }}>{hidden}<input type="hidden" name="total" value={total} /><input type="hidden" name="key" value={x.terms_key} />
              <label>Adınız soyadınız<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
              <button style={{ width: "100%" }}>Okudum, {tl(total)} tutarıyla onaylıyorum</button></form>
          )}
        </section>
      )}

      {(x.status === "planli" || shot) && (
        <section id="izin">
          <h2>Fotoğraflarınız paylaşılsın mı?</h2>
          {flash("izin")}
          <p className="muted" style={{ marginTop: 0 }}>{x.studio}, çekiminizden kareleri kendi sitesinde ve sosyal medyada göstermek için izninizi ister. Bu izin çekim hizmetinden ayrıdır; vermeseniz de hizmetiniz aynıdır. İstediğiniz zaman bu sayfadan geri alabilirsiniz. Fotoğraftaki diğer kişiler ve çocuklar için de izin verebilecek kişi olmalısınız.</p>
          <p style={{ margin: "0 0 10px" }}>Şu an: <b>{x.share_ok ? "izin verdiniz" : x.share_ok === false ? "izin vermediniz" : "cevaplamadınız, paylaşılmıyor"}</b>{x.share_at && <span className="muted">, {stamp(x.share_at)}</span>}</p>
          <div className="btns">
            {x.share_ok !== true && <form action={share}>{hidden}<input type="hidden" name="ok" value="1" /><button className="ghost">İzin veriyorum</button></form>}
            {x.share_ok !== false && <form action={share}>{hidden}<input type="hidden" name="ok" value="0" /><button className="ghost">{x.share_ok ? "İznimi geri alıyorum" : "İzin vermiyorum"}</button></form>}
          </div>
        </section>
      )}

      {x.stage === "teslim" && (x.rating ? <section id="puan">{flash("puan")}<p className="muted">Verdiğiniz puan: {x.rating} / 5</p></section> : x.active && (
        <section id="puan">
          <h2>Memnun kaldınız mı?</h2>
          {flash("puan")}
          <form action={rate}>{hidden}
            <fieldset className="stars" aria-label="Puanınız">{[5, 4, 3, 2, 1].map((n) => <label key={n}><input type="radio" name="rating" value={n} required aria-label={`${n} yıldız`} />★</label>)}</fieldset>
            <label>Eklemek istediğiniz (isteğe bağlı)<input name="note" maxLength={300} /></label><button>Puanı gönder</button></form>
        </section>
      ))}

      <p className="btns" style={{ marginTop: 22, alignItems: "center" }}>{call && <a className="btn ghost" href={call}>Stüdyoyu ara: {x.phone}</a>}{!live && x.slug && <Link href={`/r/${x.slug}`}>Yeni gün seç</Link>}</p>
      {x.status === "talep" && Number(x.paid) <= 0 && (
        <details><summary className="more">Vazgeçtim, talebimi geri çek</summary><p className="muted">Ayrılan gün boşalır, geri alamazsınız.</p><form action={cancel}>{hidden}<button className="danger">Evet, geri çek</button></form></details>
      )}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>{sp.yeni && "Bu sayfayı kaydedin, çekiminizle ilgili her şey burada olacak. "}FotoPlan ile hazırlandı · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
    </div>
  );
}
