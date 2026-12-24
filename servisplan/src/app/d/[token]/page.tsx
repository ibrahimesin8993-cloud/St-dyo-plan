import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { WO_STATUS, fdate, fdateY, fmtPlate, km, localDate, tl } from "@/lib/util";

type Pub = {
  shop: string; shop_phone: string | null; active: boolean; no: number; status: string; plate: string; brand: string | null; model: string | null;
  km_in: number | null; complaint: string | null; notes: string | null; opened_at: string; delivered_at: string | null; approved_at: string | null;
  next_km: number | null; next_date: string | null; discount: number; parts: number; labor: number; vat: number; total: number;
  lines: { kind: string; name: string; qty: number; unit_price: number; vat: number }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STEPS = ["acik", "islemde", "hazir", "teslim"];
const MSG: Record<string, string> = {
  ok: "Teşekkürler, onayın işletmeye iletildi.",
  bos: "Henüz onaylanacak kalem yok.",
  kapali: "İşletme şu an online onay almıyor, lütfen telefonla bildir.",
  yok: "Bu iş emri artık onaylanamaz.",
};

async function approve(f: FormData) {
  "use server";
  const token = String(f.get("token") ?? "");
  if (!UUID.test(token)) redirect("/");
  const supabase = await createClient();
  const { data } = await supabase.rpc("approve_work_order", { p_token: token });
  redirect(`/d/${token}?s=${encodeURIComponent(String(data ?? "yok"))}`);
}

export const metadata = { title: "Araç durumu", robots: { index: false } };

export default async function Durum({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ s?: string }> }) {
  const { token } = await params;
  const { s } = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_work_order", { p_token: token });
  if (!data) notFound();
  const o = data as Pub;
  const step = o.status === "parca" ? 1 : STEPS.indexOf(o.status);
  return (
    <div className="auth" style={{ maxWidth: 680 }}>
      <p className="muted" style={{ margin: 0 }}>{o.shop}{o.shop_phone && <> · <a href={`tel:${o.shop_phone}`}>{o.shop_phone}</a></>}</p>
      <div className="row" style={{ margin: "6px 0" }}>
        <h1>İş emri #{o.no}</h1>
        <span className="plate big">{fmtPlate(o.plate)}</span>
      </div>
      <p className="muted" style={{ marginTop: 0 }}>{[o.brand, o.model].filter(Boolean).join(" ")}{o.km_in ? ` · ${km(o.km_in)}` : ""} · {fdate(localDate(o.opened_at))}</p>
      {s && MSG[s] && <p className="note" role="status">{MSG[s]}</p>}
      <div className="steps" aria-label="Durum">
        {["Kabul edildi", o.status === "parca" ? "Parça bekleniyor" : "İşlemde", "Hazır", "Teslim edildi"].map((t, i) => (
          <span key={t} className={i <= step ? "on" : ""}>{t}</span>
        ))}
      </div>
      <p style={{ fontSize: 18 }}><b>{WO_STATUS[o.status]?.[0]}</b>{o.status === "hazir" && " · Aracınızı teslim alabilirsiniz."}</p>
      {o.complaint && <p><b>Talep:</b> {o.complaint}</p>}
      {o.notes && <p style={{ whiteSpace: "pre-wrap" }}><b>Yapılan işlemler:</b> {o.notes}</p>}
      <div className="scroll">
        <table>
          <thead><tr><th>Kalem</th><th className="num">Miktar</th><th className="num">Tutar (KDV dahil)</th></tr></thead>
          <tbody>
            {o.lines.map((l, i) => (
              <tr key={i}>
                <td>{l.name} <span className="muted">· {l.kind === "iscilik" ? "işçilik" : "parça"}</span></td>
                <td className="num">{Number(l.qty).toLocaleString("tr-TR")}</td>
                <td className="num">{tl(Number(l.qty) * Number(l.unit_price) * (1 + l.vat / 100))}</td>
              </tr>
            ))}
            {!o.lines.length && <tr><td colSpan={3} className="muted">Kalemler henüz eklenmedi.</td></tr>}
            <tr className="total"><td colSpan={2}>KDV</td><td className="num">{tl(o.vat)}</td></tr>
            {Number(o.discount) > 0 && <tr className="total"><td colSpan={2}>İskonto</td><td className="num">−{tl(o.discount)}</td></tr>}
            <tr className="total grand"><td colSpan={2}>Toplam</td><td className="num">{tl(o.total)}</td></tr>
          </tbody>
        </table>
      </div>
      {o.approved_at ? (
        <p className="note">Teklifi {new Date(o.approved_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" })} tarihinde onayladın.</p>
      ) : o.lines.length > 0 && o.active && o.status !== "teslim" ? (
        <form action={approve} style={{ marginTop: 16 }}>
          <input type="hidden" name="token" value={token} />
          <button style={{ width: "100%" }}>Kalemleri ve tutarı onaylıyorum</button>
          <p className="muted" style={{ fontSize: 13 }}>Değişiklik istersen işletmeyi ara.</p>
        </form>
      ) : null}
      {o.status === "teslim" && (o.next_date || o.next_km) && (
        <p className="note">Sonraki bakım: <b>{[o.next_date ? fdateY(o.next_date) : "", o.next_km ? km(o.next_km) : ""].filter(Boolean).join(" / ")}</b> (hangisi önce gelirse)</p>
      )}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>Bu sayfa yalnızca bağlantıya sahip olanlarca görülebilir. ServisPlan ile hazırlandı.</p>
    </div>
  );
}
