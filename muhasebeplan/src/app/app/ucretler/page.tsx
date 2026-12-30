import Link from "next/link";
import { requireOffice, siteUrl, type Charge, type Client, type Stats } from "@/lib/office";
import { CHARGE, MONTHS, PAYKIND, addMonth, collect, fdate, isMonth, net, periodName, tl, today, waLink } from "@/lib/util";
import { addPayment, deletePayment, raiseFees, saveCharge } from "../actions";
import Flash from "../Flash";
import { WaButton, debtText } from "../parts";

export default async function Ucretler({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, t = today(), ay = isMonth(sp.ay) ? sp.ay : t.slice(0, 7), next = addMonth(ay, 1), [y, mo] = ay.split("-").map(Number);
  const { supabase, office, owner } = await requireOffice();
  await supabase.rpc("fill_office", { p_office: office.id });
  const [{ data: cs }, { data: st }, { data: ch }, { data: ps }, site] = await Promise.all([
    supabase.from("clients").select("*").order("name"), supabase.from("client_stats").select("*"),
    supabase.from("charges").select("*").gte("due_on", ay + "-01").lt("due_on", next + "-01").order("due_on").limit(5000),
    supabase.from("payments").select("*").gte("date", ay + "-01").lt("date", next + "-01").order("date", { ascending: false }).order("created_at", { ascending: false }).limit(5000), siteUrl(),
  ]);
  const clients = (cs ?? []) as Client[], name = new Map(clients.map((c) => [c.id, c])), charges = (ch ?? []) as Charge[], pays = ps ?? [], late = ((st ?? []) as Stats[]).filter((x) => Number(x.overdue) > 0).sort((a, b) => b.overdue - a.overdue), here = `/app/ucretler?ay=${ay}`;
  const paying = clients.filter((c) => c.active && Number(c.monthly_fee) > 0), pct = Math.min(200, Math.max(0, Number((sp.zam ?? "").replace(",", ".")) || 0)), up = (v: number) => Math.max(Math.round((v * (1 + pct / 100)) / 50) * 50, v);
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1>{MONTHS[mo - 1]} {y} ücretleri</h1>
        <div className="btns"><Link className="btn ghost" href={`/app/ucretler?ay=${addMonth(ay, -1)}`} aria-label="Önceki ay">←</Link><Link className="btn ghost" href="/app/ucretler">Bu ay</Link><Link className="btn ghost" href={`/app/ucretler?ay=${next}`} aria-label="Sonraki ay">→</Link></div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Bu ay yazılan</span><b>{tl(charges.reduce((a, c) => a + Number(c.total), 0))}</b><span>{charges.length} satır</span></div>
        <div className="kpi"><span>Bu ay tahsilat</span><b>{tl(net(pays))}</b></div>
        <div className="kpi"><span>Günü geçen alacak</span><b>{tl(late.reduce((a, x) => a + Number(x.overdue), 0))}</b><span>{late.length} müvekkil</span></div>
        <div className="kpi"><span>Aylık sabit gelir</span><b>{tl(paying.reduce((a, c) => a + Number(c.monthly_fee), 0))}</b><span>{paying.length} müvekkil, KDV hariç</span></div>
      </div>
      <details className="add">
        <summary className="btn">+ Ödeme al</summary>
        <div className="box"><form action={addPayment} className="grid"><input type="hidden" name="back" value={here} />
          <label>Müvekkil<select name="client_id" required>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Tür<select name="kind">{Object.entries(PAYKIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Tutar (₺)<input type="number" name="amount" min={0.01} step="0.01" required /></label><label>Yöntem<select name="method"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label><label>Tarih<input type="date" name="date" defaultValue={t} /></label><button>Kaydet</button></form></div>
      </details>
      {late.length > 0 && (
        <div className="box alert">
          <h2>Günü geçen alacaklar</h2>
          <ul className="list">{late.map((x) => { const c = name.get(x.client_id); return c && <li key={c.id}><span><Link href={`/app/muvekkiller/${c.id}`}><b>{c.name}</b></Link> <span className="muted">{Number(c.monthly_fee) > 0 && `yaklaşık ${Math.max(1, Math.round(Number(x.overdue) / collect(Number(c.monthly_fee), Number(office.vat_rate), c.withhold ? Number(office.withhold_rate) : 0)))} aylık`}</span></span><span className="btns" style={{ alignItems: "center" }}><b>{tl(x.overdue)}</b><WaButton href={waLink(c.phone, debtText(office.name, c, Number(x.overdue), office.payment_note, site))} label="Hatırlat" /></span></li>; })}</ul>
        </div>
      )}
      <div className="box scroll">
        <h2>Yazılan ücretler</h2>
        <table>
          <thead><tr><th>Müvekkil</th><th>Ne için</th><th>Son gün</th><th className="r">Brüt</th><th className="r">KDV</th><th className="r">Stopaj</th><th className="r">Tahsil edilecek</th><th>Makbuz no</th></tr></thead>
          <tbody>
            {charges.map((c) => (
              <tr key={c.id}><td><Link href={`/app/muvekkiller/${c.client_id}`}>{name.get(c.client_id)?.name}</Link></td><td>{c.kind === "aylik" ? `${CHARGE.aylik}, ${periodName(c.period!)}` : c.title}</td><td>{fdate(c.due_on)}</td><td className="r">{tl(c.amount)}</td><td className="r">{Number(c.vat_rate) > 0 ? tl((Number(c.amount) * Number(c.vat_rate)) / 100) : "–"}</td><td className="r">{Number(c.withhold_rate) > 0 ? `−${tl((Number(c.amount) * Number(c.withhold_rate)) / 100)}` : "–"}</td><td className="r"><b>{tl(c.total)}</b></td>
                <td><form action={saveCharge} style={{ display: "flex", gap: 6 }} key={c.receipt_no}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="amount" value={Number(c.amount)} /><input type="hidden" name="back" value={here} /><input name="receipt_no" maxLength={40} defaultValue={c.receipt_no ?? ""} aria-label="Makbuz no" style={{ width: 130 }} /><button className="ghost small">Yaz</button></form></td></tr>
            ))}
            {!charges.length && <tr><td colSpan={8} className="muted">Bu ay yazılmış ücret yok. Müvekkil kartına aylık ücret yazınca her ay başında kendiliğinden açılır.</td></tr>}
          </tbody>
        </table>
        <p className="muted">Serbest meslek makbuzunun yerine geçmez. Makbuzu e-SMM uygulamandan kes, numarasını buraya yaz.</p>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Gelen ödemeler</h2>
          <ul className="list">{pays.map((p) => <li key={p.id}><span>{fdate(p.date)} <Link href={`/app/muvekkiller/${p.client_id}`}>{name.get(p.client_id)?.name}</Link> <span className="muted">{PAYKIND[p.kind]}, {p.method}</span></span><span><b>{p.kind === "iade" && "−"}{tl(p.amount)}</b> <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>)}{!pays.length && <li className="muted">Bu ay ödeme yok</li>}</ul>
        </div>
        {owner && paying.length > 0 && (
          <div className="box" id="zam">
            <h2>Toplu zam</h2>
            <p className="muted">Bütün aylık ücretler yüzdeyle artar ve 50 ₺&apos;ye yuvarlanır. Yazılmış ücretler değişmez, yeni tutar sonraki aydan başlar.</p>
            <form className="btns" style={{ alignItems: "end" }} action="/app/ucretler#zam"><input type="hidden" name="ay" value={ay} /><label style={{ margin: 0 }}>Zam oranı (%) <input name="zam" type="number" min={0.1} max={200} step="0.01" required defaultValue={pct || ""} style={{ width: 130 }} /></label><button className="ghost">Önce göster</button></form>
            {pct > 0 && <>
              <ul className="list" style={{ marginTop: 10 }}>{paying.map((c) => <li key={c.id}><span>{c.name}</span><span className="muted">{tl(c.monthly_fee)} → <b style={{ color: "var(--ink)" }}>{tl(up(Number(c.monthly_fee)))}</b></span></li>)}</ul>
              <form action={raiseFees} style={{ marginTop: 12 }}><input type="hidden" name="pct" value={pct} /><button>{paying.length} müvekkile %{pct.toLocaleString("tr-TR")} zam yap</button></form></>}
          </div>
        )}
      </div>
    </>
  );
}
