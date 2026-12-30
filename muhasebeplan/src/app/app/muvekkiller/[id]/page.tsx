import Link from "next/link";
import { notFound } from "next/navigation";
import { FILING_Q, requireOffice, siteUrl, type Charge, type Client, type DocItem, type DutyType, type Filing, type Matter, type Stats } from "@/lib/office";
import { CHARGE, MATTERS, PAYKIND, STAGES, UUID, addDays, collect, fdate, hasLaw, hasTax, periodName, tl, today, waLink, ydate } from "@/lib/util";
import { addCharge, addPayment, deleteCharge, deleteClient, deletePayment, renewClientLink, saveCharge, saveWork, updateClient } from "../../actions";
import Flash from "../../Flash";
import CopyLink from "../../ayarlar/CopyLink";
import { DueTag, FilingTag, WaButton, debtText } from "../../parts";
import { DutyPicks } from "../duties";

export default async function Muvekkil({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params, { m } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, owner, office } = await requireOffice(), tax = hasTax(office.kind), law = hasLaw(office.kind);
  const [{ data }, { data: st }, { data: fs }, { data: ds }, { data: ms }, { data: ch }, { data: pays }, { data: types }, { data: cd }, site] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("client_stats").select("*").eq("client_id", id).maybeSingle(),
    supabase.from("filings").select(FILING_Q).eq("client_id", id).gte("due_on", addDays(today(), -100)).order("due_on", { ascending: false }).limit(60),
    supabase.from("doc_items").select("*").eq("client_id", id).is("got_at", null).order("period"),
    supabase.from("matters").select("*").eq("client_id", id).order("opened_on", { ascending: false }),
    supabase.from("charges").select("*").eq("client_id", id).order("due_on", { ascending: false }).order("created_at", { ascending: false }).limit(100),
    supabase.from("payments").select("*").eq("client_id", id).order("date", { ascending: false }).order("created_at", { ascending: false }).limit(100),
    supabase.from("duty_types").select("*").order("sort").order("name"),
    supabase.from("client_duties").select("duty_type_id").eq("client_id", id),
    siteUrl(),
  ]);
  if (!data) notFound();
  const c = data as Client, x = st as Stats | null, here = `/app/muvekkiller/${id}`, balance = Number(x?.balance ?? 0), overdue = Number(x?.overdue ?? 0), filings = (fs ?? []) as Filing[], open = filings.filter((f) => ["bekliyor", "hazir"].includes(f.status)).reverse(), done = filings.filter((f) => f.status === "verildi"), matters = (ms ?? []) as Matter[], charges = (ch ?? []) as Charge[], docs = (ds ?? []) as DocItem[], chosen = (cd ?? []).map((d) => d.duty_type_id as string);
  const { data: hit } = await supabase.rpc("conflicts", { p_office: office.id, p_client: c.name, p_opponent: "" }), warn = (hit ?? []) as string[], fee = Number(c.monthly_fee), link = `${site}/d/${c.token}`;
  const hid = <><input type="hidden" name="client_id" value={id} /><input type="hidden" name="back" value={here} /></>;
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/muvekkiller">← Müvekkiller</Link></p>
      <div className="row">
        <h1>{c.name} {!c.active && <span className="tag">ayrıldı</span>}</h1>
        <WaButton href={waLink(c.phone, overdue > 0 ? debtText(office.name, c, overdue, office.payment_note, site) : `Merhaba ${c.contact ? c.contact.split(" ")[0] : c.name}, `)} label={overdue > 0 ? "Hesabı hatırlat" : "WhatsApp yaz"} />
      </div>
      <p className="muted" style={{ marginTop: -8 }}>{[c.contact, c.phone, c.tax_no && `VKN / TCKN ${c.tax_no}`, c.tax_office].filter(Boolean).join(" · ")}</p>
      {warn.length > 0 && <div className="note warn">Menfaat çatışması olabilir: {warn.join("; ")}.</div>}
      <div className="kpis">
        <div className="kpi"><span>{balance >= 0 ? "Bakiye (borç)" : "Avans"}</span><b style={{ color: overdue > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(balance))}</b><span>{overdue > 0 ? `${tl(overdue)} günü geçti` : "gecikme yok"}</span></div>
        <div className="kpi"><span>Aylık ücret</span><b>{fee > 0 ? tl(fee) : "–"}</b><span>{fee > 0 && `tahsil edilecek ${tl(collect(fee, Number(office.vat_rate), c.withhold ? Number(office.withhold_rate) : 0))}`}</span></div>
        {tax && <div className="kpi"><span>Bekleyen beyanname</span><b>{open.length}</b><span>{open[0] && `ilki ${fdate(open[0].due_on)}`}</span></div>}
        {tax && <div className="kpi"><span>Eksik evrak</span><b>{docs.length}</b></div>}
        {law && <div className="kpi"><span>Açık dosya</span><b>{matters.filter((y) => y.stage !== "kapandi").length}</b></div>}
      </div>
      <div className="cols">
        {tax && (
          <div className="box">
            <h2>Beyannameler</h2>
            <ul className="list">{open.map((f) => <li key={f.id}><span><Link href={`/app/beyanname?ay=${f.due_on.slice(0, 7)}&tur=${encodeURIComponent(f.name)}`}><b>{f.name}</b></Link> <span className="muted">{periodName(f.period, f.every)}, {ydate(f.due_on)}</span></span><span className="btns"><FilingTag s={f.status} /><DueTag d={f.due_on} /></span></li>)}</ul>
            {!open.length && <p className="muted">Bekleyen beyanname yok.</p>}
            {done.length > 0 && <details><summary className="more">Son 100 günde verilenler ({done.length})</summary><ul className="list">{done.map((f) => <li key={f.id}><span>{f.name} <span className="muted">{periodName(f.period, f.every)}</span></span><span>{f.amount === null ? "–" : tl(f.amount)}</span></li>)}</ul></details>}
            {docs.length > 0 && <p className="note" style={{ margin: "12px 0 0" }}>Eksik evrak: {docs.map((d) => `${d.name} (${periodName(d.period)})`).join(", ")}. <Link href="/app/evrak?f=eksik">Evrak listesi</Link></p>}
          </div>
        )}
        {law && (
          <div className="box">
            <h2>Dosyalar</h2>
            <ul className="list">{matters.map((y) => <li key={y.id}><span><Link href={`/app/dosyalar/${y.id}`}><b>{y.title}</b></Link> <span className="muted">{[MATTERS[y.kind], y.file_no].filter(Boolean).join(", ")}</span></span><span className="btns">{y.restricted && <span className="tag b">gizli</span>}<span className="tag">{STAGES[y.stage]}</span></span></li>)}</ul>
            {!matters.length && <p className="muted">Dosya yok.</p>}
            <p><Link href={`/app/dosyalar?muvekkil=${id}#yeni`}>Dosya aç</Link></p>
          </div>
        )}
        <div className="box">
          <h2>Ödeme al</h2>
          <form action={addPayment} key={(pays ?? []).length + String(balance)}>{hid}
            <div className="fields" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))" }}>
              <label>Tutar (₺)<input type="number" name="amount" min={0.01} step="0.01" required defaultValue={balance > 0 ? balance : undefined} /></label>
              <label>Tür<select name="kind">{Object.entries(PAYKIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Yöntem<select name="method"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
              <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            </div>
            <button>Ödemeyi kaydet</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>{(pays ?? []).slice(0, 12).map((p) => <li key={p.id}><span>{ydate(p.date)} <span className="muted">{PAYKIND[p.kind]}, {p.method}</span></span><span><b>{p.kind === "iade" && "−"}{tl(p.amount)}</b> <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>)}</ul>
        </div>
        <div className="box">
          <h2>Ücret ve masraflar</h2>
          <ul className="list">{charges.slice(0, 14).map((y) => (
            <li key={y.id}><span>{y.kind === "aylik" ? `Aylık ücret, ${periodName(y.period!)}` : y.matter_id && matters.find((z) => z.id === y.matter_id) ? `${y.title}, ${matters.find((z) => z.id === y.matter_id)!.title}` : y.title}<br /><span className="muted">son gün {ydate(y.due_on)}{y.receipt_no && `, makbuz ${y.receipt_no}`}{Number(y.total) !== Number(y.amount) && `, brüt ${tl(y.amount)}`}</span></span>
              <span className="btns" style={{ alignItems: "center" }}><b>{tl(y.total)}</b><details><summary className="more">düzenle</summary>
                <form action={saveCharge}><input type="hidden" name="id" value={y.id} /><input type="hidden" name="back" value={here} /><label>Brüt tutar<input type="number" name="amount" min={0.01} step="0.01" required defaultValue={Number(y.amount)} /></label><label>Son gün<input type="date" name="due_on" defaultValue={y.due_on} /></label><label>Makbuz no<input name="receipt_no" maxLength={40} defaultValue={y.receipt_no ?? ""} /></label><button className="ghost">Kaydet</button></form>
                <form action={deleteCharge}><input type="hidden" name="id" value={y.id} /><input type="hidden" name="back" value={here} /><button className="danger">Satırı sil</button></form></details></span></li>
          ))}{!charges.length && <li className="muted">Hesaba yazılmış ücret yok</li>}</ul>
          <details><summary className="more">Ücret ya da masraf ekle</summary>
            <form action={addCharge}>{hid}
              <div className="fields"><label>Tür<select name="kind">{Object.entries(CHARGE).filter(([k]) => k !== "aylik").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label>Açıklama<input name="title" maxLength={120} placeholder="Ör. şirket kuruluşu" /></label><label>Tutar (₺, KDV hariç)<input type="number" name="amount" min={0.01} step="0.01" required /></label><label>Son ödeme<input type="date" name="due_on" defaultValue={today()} /></label></div>
              <button className="ghost">Hesaba yaz</button><p className="muted">Ücrete KDV eklenir{c.withhold && ", stopaj düşülür"}. Masraf ve devreden borç yazdığın tutarla işlenir.</p>
            </form></details>
        </div>
        {tax && (
          <div className="box">
            <h2>Verdiği beyannameler ve evrak</h2>
            <form action={saveWork} key={JSON.stringify([chosen, c.doc_list])}><input type="hidden" name="id" value={id} /><input type="hidden" name="duties" value="1" />
              <DutyPicks list={((types ?? []) as DutyType[]).filter((t) => t.active || chosen.includes(t.id))} chosen={chosen} />
              <label>Her ay istenen evrak (her satıra bir tane)<textarea name="doc_list" rows={5} defaultValue={c.doc_list.join("\n")} /></label>
              <button className="ghost">Kaydet</button></form>
          </div>
        )}
        <div className="box">
          <h2>Müvekkilin sayfası</h2>
          {c.share_page && c.active ? <><p className="muted">Eksik evrakını işaretler, ödeyeceği vergiyi, duruşma gününü ve hesabını görür. Vergi numarası, dosya adı, karşı taraf ve gizli dosyalar görünmez.</p><CopyLink url={link} />
            <div className="btns" style={{ marginTop: 10 }}><WaButton href={waLink(c.phone, `Merhaba ${c.contact ? c.contact.split(" ")[0] : c.name}, evrak listeniz, vergi ödemeleriniz ve hesabınız bu sayfada: ${link} ${office.name}`)} label="Bağlantıyı gönder" /><form action={renewClientLink}><input type="hidden" name="id" value={id} /><button className="link">Bağlantıyı yenile</button></form></div></> : <p className="muted">Sayfa kapalı. Aşağıdaki bilgilerden açabilirsin.</p>}
        </div>
        <div className="box">
          <h2>Bilgiler</h2>
          <form action={updateClient} key={JSON.stringify(c)}><input type="hidden" name="id" value={id} />
            <div className="fields">
              <label>Tür<select name="kind" defaultValue={c.kind}><option value="tuzel">Şirket, dernek, kurum</option><option value="gercek">Şahıs</option></select></label>
              <label>Ad ya da unvan<input name="name" defaultValue={c.name} required minLength={2} maxLength={160} /></label>
              <label>Yetkili kişi<input name="contact" maxLength={100} defaultValue={c.contact ?? ""} /></label>
              <label>Telefon<input name="phone" type="tel" maxLength={30} defaultValue={c.phone ?? ""} /></label>
              <label>E-posta<input name="email" type="email" maxLength={200} defaultValue={c.email ?? ""} /></label>
              <label>Vergi no / T.C. kimlik no<input name="tax_no" inputMode="numeric" maxLength={11} defaultValue={c.tax_no ?? ""} /></label>
              <label>Vergi dairesi<input name="tax_office" maxLength={60} defaultValue={c.tax_office ?? ""} /></label>
              <label>Hizmet başlangıcı<input type="date" name="since" required defaultValue={c.since} /></label>
              <label>Aylık ücret (₺, brüt)<input type="number" name="monthly_fee" min={0} step="0.01" defaultValue={fee || ""} /></label>
            </div>
            <label>Not (sağlık, ceza bilgisi yazma)<input name="note" maxLength={500} defaultValue={c.note ?? ""} /></label>
            <label className="check"><input type="checkbox" name="withhold" defaultChecked={c.withhold} /><span>Ücretten stopaj keser</span></label>
            <label className="check"><input type="checkbox" name="share_page" defaultChecked={c.share_page} /><span>Müvekkil sayfası açık</span></label>
            <label className="check"><input type="checkbox" name="consent" defaultChecked={!!c.consent_at} /><span>Aydınlatıldı, WhatsApp ile yazılabilir</span></label>
            <label className="check"><input type="checkbox" name="active" defaultChecked={c.active} /><span>Hizmet sürüyor (ayrılınca beyanname ve ücret açılmaz)</span></label>
            <button className="ghost">Bilgileri kaydet</button></form>
          <p className="muted" style={{ marginTop: 12 }}>İzin kaydı: {c.consent_at ? new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "yok"}</p>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Müvekkil isterse verilerini kendisine verebilir (m.11) ya da silebilirsin. Kalıcı silmeyi yalnızca büro sahibi yapar. Vergi ve meslek mevzuatının saklama süreleri bitmeden silme; önce &quot;hizmet sürüyor&quot; işaretini kaldırman yeterli olabilir.</p>
        <div className="btns" style={{ alignItems: "end" }}>
          <a className="btn ghost" href={`${here}/disa-aktar`}>Bütün verilerini indir (JSON)</a>
          {owner && <form action={deleteClient} className="btns" style={{ alignItems: "end" }}><input type="hidden" name="id" value={id} /><label style={{ margin: 0 }}>Onay için SİL yaz <input name="confirm" autoComplete="off" style={{ width: 140 }} /></label><button className="danger">Müvekkili ve bütün kayıtlarını kalıcı sil</button></form>}
        </div>
      </div>
    </>
  );
}
