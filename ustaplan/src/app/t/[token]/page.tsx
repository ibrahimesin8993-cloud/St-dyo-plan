import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID, VATS, amount, months, stamp, sums, tl, ydate } from "@/lib/util";
import PrintButton from "./PrintButton";

export const metadata: Metadata = { title: "Fiyat teklifiniz", robots: { index: false }, referrer: "no-referrer" };

type Pub = {
  firm: string; phone: string | null; office: string | null; tax_info: string | null; terms: string | null; no: number; title: string; customer: string; district: string | null; date: string; valid_until: string; expired: boolean; status: string; days: number;
  warranty_months: number; note: string | null; vat: number; discount: number; sub: number; total: number; paid: number; payment_note: string | null; answered_at: string | null; answer_name: string | null; can_answer: boolean; job: string | null;
  items: { kind: string; name: string; qty: number; unit: string; price: number; warranty_months: number }[];
};
const MSG: Record<string, string> = {
  eksik: "Onaylamak için adınızı soyadınızı yazın.", suresi: "Teklifin süresi doldu. Yenisi için firmayı arayın.",
  degisti: "Teklif az önce güncellendi. Yeni tutarı kontrol edip tekrar onaylayın.", gecersiz: "Bu teklif artık yanıtlanamıyor.",
};

async function answer(f: FormData, ok: boolean) {
  const token = String(f.get("token") ?? "");
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("answer_quote", { p_token: token, p_ok: ok, p_total: Number(f.get("total")) || 0, p_name: String(f.get("name") ?? ""), p_note: String(f.get("note") ?? "") });
  redirect(`/t/${token}${error || data !== "ok" ? `?hata=${encodeURIComponent(MSG[data as string] ?? "Bir sorun oluştu, tekrar deneyin.")}#cevap` : ""}`);
}
async function approve(f: FormData) {
  "use server";
  await answer(f, true);
}
async function reject(f: FormData) {
  "use server";
  await answer(f, false);
}

export default async function TeklifSayfasi({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ hata?: string }> }) {
  const { token } = await params;
  const { hata } = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_quote", { p_token: token });
  if (!data) notFound();
  const q = data as Pub, s = sums(q.items, q.discount, q.vat);
  return (
    <div className="auth doc" style={{ margin: "min(6vh,40px) auto" }}>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div><h1 style={{ fontSize: 30, margin: 0 }}>{q.firm}</h1><p className="muted" style={{ margin: "4px 0 0" }}>{[q.office, q.tax_info, q.phone].filter(Boolean).join(" · ")}</p></div>
        <div style={{ textAlign: "right" }}><b>Teklif no {q.no}</b><p className="muted" style={{ margin: 0 }}>{ydate(q.date)}</p></div>
      </div>
      {q.status === "onaylandi" && <p className="note" role="status"><b>Teklifi onayladınız.</b> {q.answer_name && `${q.answer_name}, `}{stamp(q.answered_at!)}. {q.job ? <Link href={`/d/${q.job}`}>İş gününü ve durumunu gör</Link> : "Firma iş gününü belirlemek için sizi arayacak."}</p>}
      {q.status === "reddedildi" && <p className="note warn" role="status">Bu teklifi istemediğinizi ilettiniz. Fikriniz değişirse firmayı arayın.</p>}
      {q.status === "gonderildi" && q.expired && <p className="note warn">Teklifin süresi {ydate(q.valid_until)} tarihinde doldu. Güncel fiyat için firmayı arayın.</p>}
      <p style={{ margin: "14px 0 0" }}>Sayın {q.customer}{q.district && `, ${q.district}`}</p>
      <h2 style={{ fontSize: 22, margin: "4px 0 0" }}>{q.title}</h2>
      <div className="scroll">
        <table>
          <thead><tr><th>Yapılacak iş ve malzeme</th><th>Miktar</th><th>Birim fiyat</th><th>Tutar</th></tr></thead>
          <tbody>{q.items.map((i, n) => <tr key={n}><td>{i.name}{i.warranty_months > 0 && <span className="muted"> · {months(i.warranty_months)} garanti</span>}</td><td>{amount(i.qty, i.unit)}</td><td>{tl(i.price)}</td><td>{tl(Number(i.qty) * Number(i.price))}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="totals">
        {(Number(q.discount) > 0 || q.vat > 0) && <div><span>Ara toplam</span><span>{tl(q.sub)}</span></div>}
        {Number(q.discount) > 0 && <div><span>İndirim</span><span>−{tl(q.discount)}</span></div>}
        {q.vat > 0 && <div><span>KDV %{q.vat}</span><span>{tl(s.vat)}</span></div>}
        <div className="big"><span>Toplam</span><span>{tl(q.total)}</span></div>
        {!q.vat && <p className="muted" style={{ margin: 0, textAlign: "right" }}>{VATS[0]}</p>}
        {Number(q.paid) > 0 && <div><span>Alınan kapora</span><span>{tl(q.paid)}</span></div>}
      </div>
      <p>{q.warranty_months > 0 && <>İşçilik garantisi <b>{months(q.warranty_months)}</b>. </>}İş yaklaşık <b>{q.days} gün</b> sürer. Teklif <b>{ydate(q.valid_until)}</b> tarihine kadar geçerlidir.</p>
      {q.note && <p style={{ whiteSpace: "pre-line" }}>{q.note}</p>}
      {q.terms && <p className="muted" style={{ whiteSpace: "pre-line" }}>{q.terms}</p>}
      {q.payment_note && <p className="note" style={{ whiteSpace: "pre-line" }}>{q.payment_note}</p>}
      <div id="cevap" className="noprint" style={{ borderTop: "1px solid var(--line)", paddingTop: 16 }}>
        {hata && <p className="err" role="alert">{hata}</p>}
        {q.can_answer && (
          <>
            <form action={approve}>
              <input type="hidden" name="token" value={token} /><input type="hidden" name="total" value={q.total} />
              <label>Adınız soyadınız<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
              <label>Not (isteğe bağlı)<input name="note" maxLength={300} placeholder="Ör. hafta içi uygun" /></label>
              <button style={{ width: "100%", minHeight: 52, fontSize: 17 }}>{tl(q.total)} tutarındaki teklifi onayla</button>
            </form>
            <details style={{ marginTop: 8 }}><summary className="more">Bu teklifi istemiyorum</summary>
              <form action={reject}><input type="hidden" name="token" value={token} /><label>Nedeni (isteğe bağlı)<input name="note" maxLength={300} /></label><button className="danger">Teklifi reddet</button></form>
            </details>
          </>
        )}
        <p className="btns" style={{ marginTop: 14 }}><PrintButton />{q.phone && <a className="btn ghost" href={`tel:${q.phone.replace(/[^\d+]/g, "")}`}>Sorunuz varsa arayın</a>}</p>
        <p className="muted" style={{ fontSize: 12 }}>UstaPlan ile hazırlandı · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
      </div>
    </div>
  );
}
