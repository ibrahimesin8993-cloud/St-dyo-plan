import Link from "next/link";
import { notFound } from "next/navigation";
import { RES, requireRestaurant, type Reservation, type Stats, type Table } from "@/lib/rest";
import { PAYKIND, fdate, localTime, tl, today } from "@/lib/util";
import { addPayment, deleteCustomer, deletePayment, updateCustomer } from "../../actions";
import Flash from "../../Flash";
import { StatusTag, WaButton, tableNames } from "../../parts";

export default async function Misafir({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, rest, owner } = await requireRestaurant();
  const [{ data: c }, { data: rs }, { data: pays }, { data: st }, { data: tbs }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("reservations").select(RES).eq("customer_id", id).order("starts_at", { ascending: false }),
    supabase.from("payments").select("*").eq("customer_id", id).order("date", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("customer_stats").select("*").eq("customer_id", id).maybeSingle(),
    supabase.from("tables").select("*"),
  ]);
  if (!c) notFound();
  const here = `/app/misafirler/${id}`, x = st as Stats | null, list = (rs ?? []) as Reservation[], tables = new Map(((tbs ?? []) as Table[]).map((t) => [t.id, t]));
  const balance = Number(x?.balance ?? 0);
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/misafirler">← Misafirler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 30 }}>{c.name}{c.company && <span className="muted" style={{ fontSize: 18 }}> · {c.company}</span>}</h1>
        <div className="btns" style={{ alignItems: "center" }}>
          <Link className="btn" href={`/app/masa-plani?c=${id}`}>+ Rezervasyon</Link>
          <WaButton phone={c.phone} text={`Merhaba ${c.name.split(" ")[0]}, `} label="WhatsApp yaz" />
        </div>
      </div>
      {(x?.noshows_year ?? 0) >= rest.noshow_limit && <div className="note warn">Son bir yılda {x!.noshows_year} kez gelmedi. İnternetten yaptığı rezervasyon onayına düşer; telefonda teyit ya da kapora iste.</div>}
      <div className="kpis">
        <div className="kpi"><span>Geldi</span><b>{x?.visits ?? 0}</b><span>toplam {x?.guests ?? 0} kişi ağırladın</span></div>
        <div className="kpi"><span>Gelmedi</span><b>{x?.noshows ?? 0}</b><span>{x?.cancels ?? 0} kez haber verip iptal etti</span></div>
        <div className="kpi"><span>Ödenen</span><b>{tl(x?.paid)}</b></div>
        <div className="kpi"><span>{balance >= 0 ? "Cari borç" : "Avans"}</span><b style={{ color: balance > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(balance))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Rezervasyonlar</h2>
          <ul className="list">
            {list.slice(0, 40).map((r) => (
              <li key={r.id}><Link href={`/app/rezervasyon/${r.id}`}>{fdate(r.day)} {localTime(r.starts_at)} · {r.party} kişi{tableNames(r, tables) && ` · ${tableNames(r, tables)}`}</Link><span>{r.total != null && tl(r.total)} <StatusTag status={r.status} /></span></li>
            ))}
            {!list.length && <li className="muted">Henüz rezervasyon yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Ödemeler ve cari</h2>
          <form action={addPayment} key={(pays ?? []).length + String(balance)}>
            <input type="hidden" name="customer_id" value={id} /><input type="hidden" name="back" value={here} />
            <div className="fields" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))" }}>
              <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required defaultValue={balance > 0 ? balance : undefined} /></label>
              <label>Tür<select name="kind"><option value="hesap">Hesap / borç ödemesi</option><option value="kapora">Kapora</option><option value="iade">Misafire iade</option></select></label>
              <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
              <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            </div>
            <button>Kaydet</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => (
              <li key={p.id}><span>{fdate(p.date)} · {PAYKIND[p.kind]} · {p.method}</span>
                <span><b>{p.kind === "iade" && "−"}{tl(p.amount)}</b> <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>
            ))}
          </ul>
          <p className="muted">Cari: yazdığın hesaplar ve gelinmeyen rezervasyonda yanan kapora, eksi alınan ödemeler. İptal edilen rezervasyonun kaporası iade edilene kadar avans görünür.</p>
        </div>
        <div className="box">
          <h2>Bilgiler</h2>
          <form action={updateCustomer} key={JSON.stringify(c)}>
            <input type="hidden" name="id" value={id} />
            <label>Ad soyad<input name="name" defaultValue={c.name} required minLength={2} maxLength={100} /></label>
            <label>Telefon<input name="phone" type="tel" maxLength={30} defaultValue={c.phone ?? ""} /></label>
            <label>Firma<input name="company" maxLength={100} defaultValue={c.company ?? ""} /></label>
            <label>E-posta<input name="email" type="email" maxLength={200} defaultValue={c.email ?? ""} /></label>
            <label>Not (alerji gibi sağlık bilgisi yazma)<input name="note" maxLength={500} defaultValue={c.note ?? ""} /></label>
            <label className="check"><input type="checkbox" name="consent" defaultChecked={!!c.consent_at} /><span>Aydınlatıldı, WhatsApp ile yazılabilir</span></label>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>İzin kaydı: {c.consent_at ? new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "yok"}{c.source === "online" && " (online rezervasyon formundan)"}</p>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Misafir isterse verilerini kendisine verebilir (m.11) veya silme talebinde tamamen silebilirsin. Kalıcı silmeyi yalnızca işletme sahibi yapabilir.</p>
        <div className="btns" style={{ alignItems: "end" }}>
          <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
          {owner && (
            <form action={deleteCustomer} className="btns" style={{ alignItems: "end" }}>
              <input type="hidden" name="id" value={id} />
              <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
              <button className="danger">Misafiri ve tüm kayıtlarını kalıcı sil</button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
