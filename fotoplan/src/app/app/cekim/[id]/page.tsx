import Link from "next/link";
import { notFound } from "next/navigation";
import { SHOOT, requireStudio, siteUrl, type Leave, type Resource, type Shoot, type Totals } from "@/lib/studio";
import { PAYKIND, STAGES, UUID, addDays, at, daysLeft, fullDate, hour, localDate, mapLink, span, stagesOf, stamp, tl, today, ydate } from "@/lib/util";
import { addItem, addPayment, deleteItem, deletePayment, deleteShoot, saveCrew, saveDelivery, saveFee, savePrice, setStage, toggleDone, updateShoot } from "../../actions";
import CopyLink from "../../ayarlar/CopyLink";
import CheckList from "../../CheckList";
import Flash from "../../Flash";
import { crewBusy } from "../../busy";
import { CrewPicker, NextMessage, NextStage, Stars, StatusButtons, StatusTag, Steps, customerName } from "../../parts";

type Item = { id: string; name: string; qty: number; price: number; cost: number; by_selection: boolean };
type Pay = { id: string; kind: string; amount: number; method: string; date: string };

export default async function Cekim({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, studio } = await requireStudio();
  const { data } = await supabase.from("shoots").select(SHOOT).eq("id", id).maybeSingle();
  if (!data) notFound();
  const x = data as Shoot, d = localDate(x.starts_at), here = `/app/cekim/${id}`;
  const [{ data: rs }, { data: near }, { data: ls }, { data: ps }, { data: tt }, { data: is }, site] = await Promise.all([
    supabase.from("resources").select("*").order("sort").order("name"),
    supabase.from("shoots").select(SHOOT).in("status", ["talep", "planli"]).gte("busy_until", at(addDays(d, -1), "00:00")).lt("starts_at", at(addDays(d, 3), "00:00")),
    supabase.from("leaves").select("*").lte("starts", d).gte("ends", d),
    supabase.from("payments").select("*").eq("shoot_id", id).order("date").order("created_at"),
    supabase.from("shoot_totals").select("*").eq("shoot_id", id).maybeSingle(),
    supabase.from("shoot_items").select("*").eq("shoot_id", id).order("created_at").order("name"),
    siteUrl(),
  ]);
  const all = (rs ?? []) as Resource[], t = tt as Totals, items = (is ?? []) as Item[], pays = (ps ?? []) as Pay[], total = Number(t.total), left = Number(t.due), open = x.status === "talep" || x.status === "planli", shot = x.status === "cekildi";
  const busy = crewBusy(x, all, (near ?? []) as Shoot[], (ls ?? []) as Leave[], studio.gap_min), team = x.shoot_crew.map((c) => ({ c, r: all.find((r) => r.id === c.resource_id)! })).filter((y) => y.r).sort((a, b) => a.r.sort - b.r.sort);
  const depositLeft = Math.max(0, Number(x.deposit) - Number(t.paid)), over = x.selected.length - x.select_limit;
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?ay=${d.slice(0, 7)}`}>← Takvim</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 30 }}><Link href={`/app/musteriler/${x.customer_id}`}>{customerName(x)}</Link> <StatusTag x={x} /></h1>
        <div className="btns" style={{ alignItems: "center" }}><NextStage x={x} back={here} /><NextMessage x={x} studio={studio.name} site={site} left={left} note={studio.payment_note} /><StatusButtons x={x} back={here} /></div>
      </div>
      <p style={{ marginTop: 0 }}><b>{fullDate(d)}, {span(x.starts_at, x.minutes)}</b> · {x.title}{x.place && <> · <a href={mapLink(x.place)} target="_blank" rel="noopener noreferrer">{x.place}</a></>}</p>
      {x.status === "talep" && <p className="note warn">Gün tutuluyor, {depositLeft > 0 ? `${tl(depositLeft)} kapora bekleniyor` : "onayın bekleniyor"}.{x.hold_until && <> Son zaman <b>{stamp(x.hold_until)}</b>; gelmezse gün kendiliğinden boşalır.</>} Kaporayı aşağıya yazınca çekim kesinleşir.</p>}
      {x.status === "iptal" && x.cancelled_by !== "studyo" && <p className="note warn">{x.cancelled_by === "musteri" ? "Müşteri talebini kendi sayfasından geri çekti." : "Kapora süresinde gelmediği için gün boşaldı."}</p>}
      {t.crew_missing && <p className="note warn">Ekip eksik: {t.people} / {x.people} kişi{x.needs_room && !t.rooms && ", salon seçilmedi"}.</p>}
      {x.agreed_at && Number(x.agreed_total) !== total && x.status !== "iptal" && <p className="note warn">Müşteri sözleşmeyi {tl(x.agreed_total)} üzerinden onaylamıştı, tutar şimdi {tl(total)}. Sayfasında yeniden onay isteniyor.</p>}
      <div className="cols">
        <div className="box" id="hesap">
          <h2>Hesap</h2>
          <ul className="list">
            <li><span>{x.title}</span><span>{tl(x.price)}</span></li>
            {items.map((i) => <li key={i.id}><span>{i.name} {Number(i.qty) !== 1 && <span className="muted">{Number(i.qty).toLocaleString("tr-TR")} adet</span>}{i.by_selection && <span className="tag">müşteri seçti</span>}</span><span>{tl(Number(i.qty) * Number(i.price))} {!i.by_selection && <form action={deleteItem} className="inline"><input type="hidden" name="id" value={id} /><input type="hidden" name="item" value={i.id} /><button className="danger">sil</button></form>}</span></li>)}
            {Number(x.discount) > 0 && <li><span>İndirim</span><span>−{tl(x.discount)}</span></li>}
            <li><b>Toplam</b><b>{tl(total)}</b></li>
            {pays.map((p) => <li key={p.id}><span>{ydate(p.date)} · {PAYKIND[p.kind]} · {p.method}</span><span>{p.kind === "iade" ? "+" : "−"}{tl(p.amount)} <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>)}
            <li className="sum"><span>{left >= 0 ? "Kalan" : "Fazla ödeme"}</span><b style={{ color: left > 0 && shot ? "var(--bad)" : undefined }}>{tl(Math.abs(left))}</b></li>
          </ul>
          {x.status !== "iptal" || Number(t.paid) > 0 ? (
            <form action={addPayment} key={String(left) + pays.length} style={{ marginTop: 10 }}>
              <input type="hidden" name="shoot_id" value={id} /><input type="hidden" name="back" value={here} />
              <div className="fields" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))" }}>
                <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required defaultValue={(open && depositLeft > 0 ? depositLeft : left > 0 ? left : undefined) || undefined} /></label>
                <label>Tür<select name="kind" defaultValue={x.status === "iptal" ? "iade" : open && depositLeft > 0 ? "kapora" : "odeme"}>{Object.entries(PAYKIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label>Yöntem<select name="method"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
                <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
              </div>
              <button>{x.status === "talep" ? "Kaporayı kaydet" : "Kaydet"}</button>
            </form>
          ) : null}
          <p className="muted" style={{ marginTop: 12 }}>Giderler {tl(t.cost)} (ekip {tl(t.fees)}). Sana kalan <b>{tl(total - Number(t.cost))}</b>. Müşteri bunu görmez.</p>
          <details className="line"><summary className="more">Ek hizmet yaz</summary>
            <form action={addItem} key={items.length} style={{ marginTop: 8 }}><input type="hidden" name="id" value={id} />
              <div className="fields"><label>Ek hizmet<input name="name" required maxLength={120} placeholder="Ör. aile albümü" /></label><label>Adet<input type="number" name="qty" min={0.5} step="0.5" defaultValue={1} required /></label><label>Birim fiyat (₺)<input type="number" name="price" min={0} step="0.01" required /></label><label>Sana maliyeti (₺)<input type="number" name="cost" min={0} step="0.01" defaultValue={0} /></label></div>
              <button className="ghost">Ekle</button></form>
          </details>
          <details className="line"><summary className="more">Fiyat, indirim ve paket içeriği</summary>
            <form action={savePrice} key={JSON.stringify([x.price, x.discount, x.deposit, x.cost, x.includes])} style={{ marginTop: 8 }}><input type="hidden" name="id" value={id} />
              <div className="fields">{([["price", "Paket fiyatı (₺)", x.price], ["discount", "İndirim (₺)", x.discount], ["deposit", "İstenen kapora (₺)", x.deposit], ["cost", "Albüm, baskı gideri (₺)", x.cost]] as const).map(([k, l, v]) => <label key={k}>{l}<input type="number" name={k} min={0} step="0.01" required defaultValue={Number(v)} /></label>)}</div>
              <label>Pakette neler var (her satır bir madde, müşteri görür)<textarea name="includes" rows={4} defaultValue={x.includes.join("\n")} /></label><button className="ghost">Tutarı kaydet</button></form>
          </details>
        </div>
        <div className="box" id="ekip">
          <h2>Ekip ve salon</h2>
          {x.status !== "iptal" && open ? (
            <form action={saveCrew} key={JSON.stringify(x.shoot_crew) + x.starts_at}><input type="hidden" name="id" value={id} /><CrewPicker all={all} busy={busy} chosen={x.shoot_crew.map((c) => c.resource_id)} /><button className="ghost">Ekibi kaydet</button></form>
          ) : <p>{team.map(({ r }) => r.name).join(", ") || "Ekip yazılmamış."}</p>}
          {team.some(({ r }) => r.kind === "kisi") && (
            <details className="line" style={{ marginTop: 8 }}><summary className="more">Ekip ücretleri ({tl(t.fees)})</summary>
              {team.filter(({ r }) => r.kind === "kisi").map(({ c, r }) => <form key={r.id + c.fee} action={saveFee} className="btns" style={{ alignItems: "end", marginTop: 8 }}><input type="hidden" name="id" value={id} /><input type="hidden" name="resource_id" value={r.id} /><label style={{ margin: 0, flex: "1 1 140px" }}>{r.name} (₺){c.fee_paid_at && " · ödendi"}<input type="number" name="fee" min={0} step="0.01" required defaultValue={Number(c.fee)} /></label><button className="ghost">Kaydet</button></form>)}
            </details>
          )}
        </div>
        <div className="box" id="teslim">
          <h2>Teslim</h2>
          {shot ? <Steps x={x} /> : <p className="muted">Çekim yapılınca teslim adımları burada başlar.</p>}
          {shot && x.stage !== "teslim" && <p>{x.due_on ? <>Teslim tarihi <b>{ydate(x.due_on)}</b>, {daysLeft(x.due_on)}.</> : `Süre, müşteri seçimini gönderince başlar (${x.delivery_days} gün).`}</p>}
          {x.delivered_at && <p>{stamp(x.delivered_at)} teslim edildi.</p>}
          {x.selected.length > 0 && (
            <div className="line">
              <p style={{ margin: "0 0 6px" }}><b>{x.selected.length} fotoğraf seçildi</b>{over > 0 && ` (${over} tanesi ek)`}{x.selected_at ? <span className="muted">, {stamp(x.selected_at)}</span> : <span className="muted">, seçim yeniden açık</span>}</p>
              <textarea readOnly rows={3} aria-label="Seçilen fotoğraflar" value={x.selected.join(", ")} />
              {x.selected_note && <p className="note" style={{ margin: "8px 0 0" }}>“{x.selected_note}”</p>}
            </div>
          )}
          <form action={saveDelivery} key={JSON.stringify([x.gallery_url, x.delivery_url, x.select_limit, x.extra_price, x.delivery_days, x.has_print])} style={{ marginTop: 10 }}>
            <input type="hidden" name="id" value={id} />
            <label>Seçim galerisi (Google Drive, WeTransfer, kendi siten)<input name="gallery_url" maxLength={500} defaultValue={x.gallery_url ?? ""} placeholder="https://" inputMode="url" /></label>
            <label>Bitmiş fotoğrafların bağlantısı<input name="delivery_url" maxLength={500} defaultValue={x.delivery_url ?? ""} placeholder="https://" inputMode="url" /></label>
            <div className="fields" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))" }}>
              <label>Kaç fotoğraf seçecek<input type="number" name="select_limit" min={0} max={1000} required defaultValue={x.select_limit} /></label>
              <label>Fazlası, adet (₺)<input type="number" name="extra_price" min={0} step="0.01" required defaultValue={Number(x.extra_price)} /></label>
              <label>Teslim (gün)<input type="number" name="delivery_days" min={0} max={365} required defaultValue={x.delivery_days} /></label>
            </div>
            <label className="check"><input type="checkbox" name="has_print" defaultChecked={x.has_print} /><span>Albüm ya da baskı var</span></label>
            <button className="ghost">Teslim bilgisini kaydet</button>
          </form>
          {shot && (
            <details className="line" style={{ marginTop: 8 }}><summary className="more">Aşamayı elle değiştir</summary>
              <form action={setStage} className="btns" style={{ alignItems: "end", marginTop: 8 }} key={x.stage}><input type="hidden" name="id" value={id} /><label style={{ margin: 0, flex: "1 1 160px" }}>Aşama<select name="stage" defaultValue={x.stage}>{stagesOf(x).map((k) => <option key={k} value={k}>{STAGES[k].name}</option>)}</select></label><button className="ghost">Değiştir</button></form>
              <p className="muted">Seçimi yeniden açarsan müşterinin listesi durur, düzeltip tekrar gönderir. Ek fotoğraf tutarı o zaman yeniden hesaplanır.</p>
            </details>
          )}
        </div>
        <div className="box">
          <h2>Müşterinin sayfası</h2>
          <CopyLink url={`${site}/d/${x.token}`} />
          <ul className="list" style={{ marginTop: 8 }}>
            <li><span>Sözleşme</span><span>{x.agreed_at ? <>{x.agreed_name}, {stamp(x.agreed_at)} <span className="tag g">{tl(x.agreed_total)} onaylandı</span></> : <span className="tag w">onaylanmadı</span>}</span></li>
            <li><span>Fotoğrafları paylaşma izni</span><span>{x.share_ok === null ? <span className="tag w">cevap yok, paylaşma</span> : x.share_ok ? <><span className="tag g">izin verdi</span> <span className="muted">{stamp(x.share_at!)}</span></> : <span className="tag r">izin vermedi, paylaşma</span>}</span></li>
            {x.rating && <li><span>Puanı{x.rating_note && <><br />“{x.rating_note}”</>}</span><Stars n={x.rating} /></li>}
          </ul>
          {x.agreed_terms && <details className="line"><summary className="more">Onaylanan sözleşme metni</summary><p style={{ whiteSpace: "pre-line", fontSize: 14 }}>{x.agreed_terms}</p></details>}
          <p className="muted">İzin kutusu çekim hizmetinden ayrıdır; müşteri istediği zaman geri alabilir. İzin yoksa fotoğrafı Instagram&apos;da, sitede ya da vitrinde kullanma.</p>
        </div>
        {x.checklist.length > 0 && x.status !== "iptal" && <div className="box"><h2>Çekim listesi <span className="muted">{x.done.length} / {x.checklist.length}</span></h2><CheckList items={x.checklist} done={x.done} save={toggleDone.bind(null, id)} /></div>}
        <div className="box">
          <h2>Gün, yer ve not</h2>
          <form action={updateShoot} key={JSON.stringify([x.starts_at, x.minutes, x.title, x.place, x.note, x.people, x.needs_room, x.hold_until])}>
            <input type="hidden" name="id" value={id} />
            <div className="fields">
              <label>Gün<input type="date" name="day" required defaultValue={d} /></label>
              <label>Başlangıç<input type="time" name="time" required defaultValue={hour(x.starts_at)} /></label>
              <label>Süre (saat)<input type="number" name="hours" min={0.25} max={24} step="any" required defaultValue={x.minutes / 60} /></label>
              <label>Kaç kişi gitmeli<input type="number" name="people" min={1} max={10} required defaultValue={x.people} /></label>
              <label>Çekimin adı<input name="title" required maxLength={100} defaultValue={x.title} /></label>
              {x.status === "talep" && <label>Kapora için son gün<input type="date" name="hold" defaultValue={x.hold_until ? localDate(new Date(new Date(x.hold_until).getTime() - 1000).toISOString()) : ""} /></label>}
            </div>
            <label>Yer<input name="place" maxLength={300} defaultValue={x.place ?? ""} placeholder={studio.address ?? "Mekân adı ve ilçe"} /></label>
            <label>Ekibin göreceği not<textarea name="note" maxLength={1000} rows={3} defaultValue={x.note ?? ""} /></label>
            <label className="check"><input type="checkbox" name="needs_room" defaultChecked={x.needs_room} /><span>Stüdyoda, salon gerekiyor</span></label>
            <button className="ghost">Değişikliği kaydet</button>
          </form>
        </div>
      </div>
      <details><summary className="more">Çekimi sil</summary>
        <form action={deleteShoot}><input type="hidden" name="id" value={id} /><p className="muted">Yanlış girilen kayıt için. Yapılmayan çekimi iptal etmen yeterli. Silersen ödemeleri müşterinin hesabında kalır.</p><button className="danger">Evet, kalıcı sil</button></form>
      </details>
    </>
  );
}
