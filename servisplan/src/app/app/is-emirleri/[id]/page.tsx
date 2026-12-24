import Link from "next/link";
import { notFound } from "next/navigation";
import { requireShop } from "@/lib/shop";
import { siteUrl } from "@/lib/site";
import { addMonths, fdate, fdateY, km, localDate, today, tl } from "@/lib/util";
import { addLine, addPayment, deleteLine, deletePayment, deleteWorkOrder, setOrderStatus, updateWorkOrder } from "../../actions";
import Flash from "../../Flash";
import { Plate, WaButton, WoTag, orderText } from "../../parts";
import PrintButton from "./PrintButton";

type Line = { id: string; kind: string; name: string; part_no: string | null; qty: number; unit_price: number; vat: number };

const NEXT: [string, string][] = [["acik", "Kabul"], ["islemde", "İşlemde"], ["parca", "Parça bekliyor"], ["hazir", "Hazır"]];

export default async function IsEmri({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, shop } = await requireShop();
  const { data: o } = await supabase.from("work_orders").select("*").eq("id", id).maybeSingle();
  if (!o) notFound();
  const [{ data: v }, { data: c }, { data: lines }, { data: t }, { data: pays }, { data: services }] = await Promise.all([
    supabase.from("vehicles").select("*").eq("id", o.vehicle_id).single(),
    supabase.from("clients").select("*").eq("id", o.client_id).single(),
    supabase.from("work_order_lines").select("*").eq("order_id", id).order("kind", { ascending: false }).order("created_at"),
    supabase.from("work_order_totals").select("*").eq("id", id).single(),
    supabase.from("payments").select("*").eq("order_id", id).order("date"),
    supabase.from("services").select("name,price,interval_km,interval_months").eq("active", true).order("name"),
  ]);
  const here = `/app/is-emirleri/${id}`;
  const L = (lines ?? []) as Line[];
  const total = Number(t?.total ?? 0);
  const paid = (pays ?? []).reduce((a, p) => a + Number(p.amount), 0);
  const link = `${await siteUrl()}/d/${o.token}`;
  const closed = o.status === "teslim" || o.status === "iptal";

  // Sonraki bakım önerisi: kalemlerdeki hizmetin bakım aralığı, yoksa işletme türüne göre varsayılan
  const matched = (services ?? []).filter((s) => L.some((l) => l.name.toLocaleLowerCase("tr-TR") === s.name.toLocaleLowerCase("tr-TR")));
  const ikm = Math.min(...matched.map((s) => s.interval_km ?? Infinity));
  const imo = Math.min(...matched.map((s) => s.interval_months ?? Infinity));
  const defKm = isFinite(ikm) ? ikm : shop.kind === "oto_servis" || shop.kind === "karma" ? 15000 : null;
  const defMo = isFinite(imo) ? imo : shop.kind === "oto_yikama" ? null : shop.kind === "lastikci" ? 6 : 12;
  const baseKm = o.km_in ?? v?.km ?? null;

  return (
    <>
      <Flash m={m} />
      <p className="noprint"><Link href="/app/is-emirleri">← İş emirleri</Link></p>
      <div className="box">
        <div className="row" style={{ marginBottom: 6 }}>
          <div>
            <p className="muted" style={{ margin: 0 }}>{shop.name}{shop.phone ? ` · ${shop.phone}` : ""}</p>
            <h1 style={{ fontSize: 28 }}>İş emri #{o.no} <WoTag status={o.status} />{o.approved_at && <span className="tag g" style={{ marginLeft: 6 }}>Müşteri onayladı</span>}</h1>
          </div>
          <Plate p={v?.plate} id={v?.id} big />
        </div>
        <p style={{ margin: "4px 0" }}>
          <b>{[v?.brand, v?.model, v?.year].filter(Boolean).join(" ") || "Araç"}</b>
          {v?.vin && <span className="muted"> · Şasi {v.vin}</span>} · Geliş: {km(o.km_in)}
        </p>
        <p style={{ margin: "4px 0" }}>
          Müşteri: <Link href={`/app/musteriler/${o.client_id}`}>{c?.name}</Link>{c?.phone && <span className="muted"> · {c.phone}</span>}
          <span className="muted"> · Açılış {fdate(localDate(o.opened_at))}{o.delivered_at && ` · Teslim ${fdate(localDate(o.delivered_at))}`}</span>
        </p>
        {o.complaint && <p style={{ margin: "8px 0 0" }}><b>Şikâyet / talep:</b> {o.complaint}</p>}
        {o.notes && <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}><b>Yapılan işlemler:</b> {o.notes}</p>}
        {!closed && (
          <div className="steps">
            {NEXT.map(([k, label]) => (
              <form key={k} action={setOrderStatus} className="inline">
                <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={k} />
                <button className={k === o.status ? "" : "ghost"} style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }}>{label}</button>
              </form>
            ))}
          </div>
        )}
        <div className="btns" style={{ alignItems: "center", marginTop: 8 }}>
          {!closed && L.length > 0 && (
            <WaButton phone={c?.phone} text={orderText(shop.name, c?.name ?? "", v?.plate ?? "", o.status, link, tl(total))}
              label={o.status === "hazir" ? "WhatsApp: aracınız hazır" : "WhatsApp: teklifi gönder"} />
          )}
          <a className="btn ghost" href={link} target="_blank" rel="noopener noreferrer">Müşteri sayfası</a>
          <PrintButton />
        </div>
      </div>

      <div className="box">
        <h2>Parça ve işçilik</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Tür</th><th>Kalem</th><th className="num">Miktar</th><th className="num">Birim (KDV hariç)</th><th className="num">KDV</th><th className="num">Tutar (KDV dahil)</th><th className="noprint"></th></tr></thead>
            <tbody>
              {L.map((l) => (
                <tr key={l.id}>
                  <td>{l.kind === "iscilik" ? "İşçilik" : "Parça"}</td>
                  <td>{l.name}{l.part_no && <span className="muted"> · {l.part_no}</span>}</td>
                  <td className="num">{Number(l.qty).toLocaleString("tr-TR")}</td>
                  <td className="num">{tl(l.unit_price)}</td>
                  <td className="num">%{l.vat}</td>
                  <td className="num">{tl(Number(l.qty) * Number(l.unit_price) * (1 + l.vat / 100))}</td>
                  <td className="noprint">{!closed && (
                    <form action={deleteLine}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="order_id" value={id} /><button className="danger">sil</button></form>
                  )}</td>
                </tr>
              ))}
              {!L.length && <tr><td colSpan={7} className="muted">Henüz kalem yok. Parça ve işçilikleri aşağıdan ekle.</td></tr>}
              <tr className="total"><td colSpan={5}>Parça</td><td className="num">{tl(t?.parts)}</td><td></td></tr>
              <tr className="total"><td colSpan={5}>İşçilik</td><td className="num">{tl(t?.labor)}</td><td></td></tr>
              <tr className="total"><td colSpan={5}>KDV</td><td className="num">{tl(t?.vat)}</td><td></td></tr>
              {Number(o.discount) > 0 && <tr className="total"><td colSpan={5}>İskonto</td><td className="num">−{tl(o.discount)}</td><td></td></tr>}
              <tr className="total grand"><td colSpan={5}>Genel toplam</td><td className="num">{tl(total)}</td><td></td></tr>
            </tbody>
          </table>
        </div>
        {!closed && (
          <form action={addLine} className="grid" style={{ marginTop: 12 }}>
            <input type="hidden" name="order_id" value={id} />
            <label>Tür<select name="kind"><option value="parca">Parça</option><option value="iscilik">İşçilik</option></select></label>
            <label>Kalem<input name="name" required list="svc" placeholder="Motor yağı 5W-30" /></label>
            <label>Parça no<input name="part_no" /></label>
            <label>Miktar<input name="qty" inputMode="decimal" defaultValue="1" /></label>
            <label>Birim fiyat (₺)<input name="unit_price" inputMode="decimal" required /></label>
            <label>KDV<select name="vat" defaultValue="20"><option value="20">%20</option><option value="10">%10</option><option value="1">%1</option><option value="0">%0</option></select></label>
            <label className="check" style={{ alignSelf: "center" }}><input type="checkbox" name="incl" /><span>Fiyat KDV dahil</span></label>
            <button>Ekle</button>
            <datalist id="svc">{(services ?? []).map((s) => <option key={s.name} value={s.name} />)}</datalist>
          </form>
        )}
      </div>

      <div className="grid2">
        {!closed && (
          <div className="box">
            <h2>Teslim et</h2>
            <form action={setOrderStatus}>
              <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="teslim" />
              <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
                <label>Geliş km<input name="km_in" inputMode="numeric" defaultValue={o.km_in ?? ""} /></label>
                <label>Sonraki bakım km<input name="next_km" inputMode="numeric" defaultValue={baseKm != null && defKm ? baseKm + defKm : ""} /></label>
                <label>Sonraki bakım tarihi<input type="date" name="next_date" defaultValue={defMo ? addMonths(today(), defMo) : ""} /></label>
              </div>
              <p className="muted" style={{ margin: "6px 0 10px" }}>Bakım tarihi yaklaşınca araç panelde &quot;Bakımı yaklaşan araçlar&quot; listesine düşer. Boş bırakırsan hatırlatma yapılmaz.</p>
              <button>Aracı teslim et</button>
            </form>
          </div>
        )}
        {o.status === "teslim" && (
          <div className="box">
            <h2>Sonraki bakım</h2>
            <p>{o.next_date ? fdateY(o.next_date) : "Tarih yok"}{o.next_km ? ` / ${km(o.next_km)}` : ""}{o.reminded_at && <span className="tag g" style={{ marginLeft: 6 }}>Hatırlatıldı</span>}</p>
            <form action={setOrderStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="hazir" /><button className="link">Teslimi geri al</button></form>
          </div>
        )}
        <div className="box">
          <h2>Tahsilat</h2>
          <p>Ödenen: <b>{tl(paid)}</b> · Kalan: <b style={{ color: total - paid > 0.5 ? "var(--bad)" : undefined }}>{tl(Math.max(total - paid, 0))}</b></p>
          <form action={addPayment} className="grid">
            <input type="hidden" name="client_id" value={o.client_id} />
            <input type="hidden" name="order_id" value={id} />
            <input type="hidden" name="back" value={here} />
            <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required defaultValue={total - paid > 0.5 ? Math.round((total - paid) * 100) / 100 : undefined} /></label>
            <label>Yöntem<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            <button>Ödeme al</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => (
              <li key={p.id}>
                <span>{fdate(p.date)} · {p.method}</span>
                <span><b>{tl(p.amount)}</b>
                  <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="box">
          <h2>Kabul bilgileri ve notlar</h2>
          <form action={updateWorkOrder}>
            <input type="hidden" name="id" value={id} />
            <label>Geliş km<input name="km_in" inputMode="numeric" defaultValue={o.km_in ?? ""} /></label>
            <label>Müşteri şikâyeti / talep<input name="complaint" defaultValue={o.complaint ?? ""} /></label>
            <label>Yapılan işlemler / usta notu<textarea name="notes" defaultValue={o.notes ?? ""} /></label>
            <label>İskonto (₺, KDV dahil toplamdan)<input name="discount" inputMode="decimal" defaultValue={Number(o.discount) || ""} /></label>
            <button className="ghost">Kaydet</button>
          </form>
        </div>
      </div>
      {!closed && (
        <div className="btns noprint">
          <form action={setOrderStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="iptal" /><button className="danger">İş emrini iptal et</button></form>
          <form action={deleteWorkOrder}><input type="hidden" name="id" value={id} /><button className="danger">Sil</button></form>
        </div>
      )}
      {o.status === "iptal" && (
        <form action={setOrderStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="acik" /><button className="link">İptali geri al</button></form>
      )}
    </>
  );
}
