import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { HEARING, UUID, daysLeft, daysTo, fullDate, hour, localDate, periodName, tl, today, ydate } from "@/lib/util";

export const metadata: Metadata = { title: "Büro sayfanız", robots: { index: false }, referrer: "no-referrer" };
type Pub = {
  office: string; phone: string | null; address: string | null; payment_note: string | null; name: string; active: boolean; slug: string | null; balance: number; overdue: number;
  docs: { id: string; period: string; name: string; sent: boolean; got: boolean }[]; taxes: { name: string; period: string; every: string; amount: number; pay_on: string }[]; hearings: { kind: string; starts_at: string; place: string | null }[]; charges: { title: string; period: string | null; total: number; due_on: string }[];
};
async function mark(f: FormData) {
  "use server";
  const t = String(f.get("token") ?? "");
  if (!UUID.test(t)) notFound();
  const ids = f.getAll("doc").map(String).filter((x) => UUID.test(x)), supabase = await createClient();
  const { data, error } = ids.length ? await supabase.rpc("mark_docs", { p_token: t, p_ids: ids }) : { data: 0, error: null };
  redirect(`/d/${t}?${!error && data ? "tamam=" + encodeURIComponent("Kaydettik, büro evrakı alınca işaretleyecek.") : "hata=" + encodeURIComponent(ids.length ? "Kaydedilemedi, büroyu arayın." : "Önce gönderdiğiniz evrakı işaretleyin.")}`);
}
export default async function MuvekkilSayfasi({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { token } = await params, sp = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient(), { data } = await supabase.rpc("public_client", { p_token: token });
  if (!data) notFound();
  const x = data as Pub, t = today(), periods = [...new Set(x.docs.map((d) => d.period))], wait = x.docs.filter((d) => !d.sent && !d.got).length, balance = Number(x.balance), taxSum = x.taxes.filter((y) => y.pay_on >= t).reduce((a, y) => a + Number(y.amount), 0);
  return (
    <div className="auth client">
      <p className="muted" style={{ margin: 0 }}>{x.office}</p><h1>{x.name}</h1>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}{sp.tamam && <p className="note" role="status">{sp.tamam}</p>}
      {x.taxes.length > 0 && (
        <section><h2>Ödenecek vergiler</h2>
          <ul className="list">{x.taxes.map((y) => <li key={y.name + y.period}><span><b>{y.name}</b> <span className="muted">{periodName(y.period, y.every)}</span><br /><span className="muted">son ödeme {ydate(y.pay_on)}</span> <span className={`tag ${daysTo(y.pay_on) < 0 ? "r" : daysTo(y.pay_on) <= 3 ? "w" : ""}`}>{daysLeft(y.pay_on)}</span></span><b>{tl(y.amount)}</b></li>)}{x.taxes.length > 1 && taxSum > 0 && <li className="sum"><span>Günü gelecekler</span><b>{tl(taxSum)}</b></li>}</ul>
          <p className="muted" style={{ marginBottom: 0 }}>Ödemeyi vergi dairesinin sitesinden ya da bankanızdan yaparsınız. Büronun hesabına göndermeyin.</p>
        </section>
      )}
      {x.docs.length > 0 && (
        <section><h2>{wait ? "Sizden beklenen evrak" : "Evrakınız"}</h2>
          <form action={mark} key={x.docs.map((d) => d.sent).join()}><input type="hidden" name="token" value={token} />
            {periods.map((p) => <div className="docs" key={p}><p className="muted" style={{ margin: "8px 0 0" }}>{periodName(p)}</p>{x.docs.filter((d) => d.period === p).map((d) => d.got || d.sent ? <label key={d.id}><input type="checkbox" checked disabled readOnly /><span>{d.name} <small className="muted">{d.got ? "büro aldı" : "gönderdiniz, büro kontrol edecek"}</small></span></label> : <label key={d.id}><input type="checkbox" name="doc" value={d.id} /><span>{d.name}</span></label>)}</div>)}
            {wait > 0 && (x.active ? <button style={{ width: "100%", marginTop: 12 }}>İşaretlediklerimi gönderdim</button> : null)}</form>
          {wait > 0 && <p className="muted" style={{ marginBottom: 0 }}>Evrakı her zamanki yolla (WhatsApp, e-posta, elden) iletin, sonra burada işaretleyin.</p>}
        </section>
      )}
      {x.hearings.length > 0 && (
        <section><h2>Duruşma günleriniz</h2>
          <ul className="list">{x.hearings.map((h) => <li key={h.starts_at}><span><b>{fullDate(localDate(h.starts_at))}, {hour(h.starts_at)}</b><br /><span className="muted">{[HEARING[h.kind], h.place].filter(Boolean).join(" · ")}</span></span></li>)}</ul></section>
      )}
      <section><h2>{balance > 0 ? "Büroya borcunuz" : balance < 0 ? "Bürodaki avansınız" : "Hesabınız"}</h2>
        <p className="big" style={{ margin: "0 0 6px" }}>{tl(Math.abs(balance))}</p>
        {Number(x.overdue) > 0 && <p className="note warn">{tl(x.overdue)} günü geçti.</p>}
        {balance > 0 && x.payment_note && <p className="note" style={{ whiteSpace: "pre-line" }}>{x.payment_note}</p>}
        {x.charges.length > 0 && <details><summary className="more">Son ücretler</summary><ul className="list">{x.charges.map((c, i) => <li key={i}><span>{c.period ? `Aylık ücret, ${periodName(c.period)}` : c.title} <span className="muted">{ydate(c.due_on)}</span></span><span>{tl(c.total)}</span></li>)}</ul></details>}
      </section>
      <p className="btns" style={{ marginTop: 22, alignItems: "center" }}>{x.phone && <a className="btn ghost" href={`tel:${x.phone.replace(/[^\d+]/g, "")}`}>Büroyu ara: {x.phone}</a>}{x.slug && <Link href={`/r/${x.slug}`}>Görüşme iste</Link>}</p>
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>Bu bağlantı size özeldir, başkasıyla paylaşmayın. BüroPlan ile hazırlandı · <Link href="/yasal/muvekkil">Aydınlatma metni</Link></p>
    </div>
  );
}
