import Link from "next/link";
import { notFound } from "next/navigation";
import { RES, requireInn, siteUrl, type Guest, type Quote, type Reservation, type Room, type Stats, type Totals } from "@/lib/inn";
import { PAYKIND, SOURCE, addDays, fdate, isDate, nights, people, stamp, stay, tl, today } from "@/lib/util";
import { addCharge, addPayment, checkOut, deleteCharge, deleteGuest, deletePayment, deleteReservation, editReservation, saveGuest, setKeepDeposit } from "../../actions";
import CopyLink from "../../ayarlar/CopyLink";
import Flash from "../../Flash";
import GuestFields from "../../GuestFields";
import { StatusButtons, StatusTag, WaButton, arrivalText, depositText, expired, guestName, roomNames, thanksText } from "../../parts";
import RoomPicker from "../../RoomPicker";

export default async function Rezervasyon({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string; in?: string; out?: string; y?: string; k?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, inn } = await requireInn();
  const { data } = await supabase.from("reservations").select(RES).eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as Reservation, here = `/app/rezervasyon/${id}`, mine = r.reservation_rooms.map((x) => x.room_id);
  // Düzenleme: tarihler adres satırından gelir, fiyat ve boşluk ona göre hesaplanır
  const a = isDate(sp.in) ? sp.in : r.check_in, b = isDate(sp.out) && sp.out > a && nights(a, sp.out) <= 365 ? sp.out : a === r.check_in ? r.check_out : addDays(a, nights(r.check_in, r.check_out));
  const adults = Number(sp.y) >= 1 && Number(sp.y) <= 99 ? Math.round(Number(sp.y)) : r.adults, children = sp.k !== undefined && Number(sp.k) >= 0 && Number(sp.k) <= 99 ? Math.round(Number(sp.k)) : r.children;
  const moved = a !== r.check_in || b !== r.check_out;
  const [{ data: rms }, { data: qs }, { data: pays }, { data: chs }, { data: gs }, { data: tt }, { data: st }, site] = await Promise.all([
    supabase.from("rooms").select("*").order("sort").order("name"),
    supabase.rpc("room_quotes", { p_inn: inn.id, p_in: a, p_out: b, p_except: id }),
    supabase.from("payments").select("*").eq("reservation_id", id).order("date").order("created_at"),
    supabase.from("charges").select("*").eq("reservation_id", id).order("created_at"),
    supabase.from("guests").select("*").eq("reservation_id", id).order("created_at"),
    supabase.from("reservation_totals").select("*").eq("reservation_id", id).single(),
    r.customer_id ? supabase.from("customer_stats").select("*").eq("customer_id", r.customer_id).maybeSingle() : Promise.resolve({ data: null }),
    siteUrl(),
  ]);
  const rooms = new Map(((rms ?? []) as Room[]).map((x) => [x.id, x])), quote = new Map(((qs ?? []) as Quote[]).map((q) => [q.room_id, q]));
  const guests = (gs ?? []) as Guest[], x = st as Stats | null, tot = tt as Totals | null;
  const total = Number(tot?.total ?? r.price), paid = Number(tot?.paid ?? 0), kapora = Number(tot?.deposit_paid ?? 0), left = total - paid, missing = Math.max(0, r.adults + r.children - guests.length);
  if (r.status === "kapali") {
    return (
      <>
        <Flash m={sp.m} />
        <p><Link href={`/app/takvim?d=${addDays(r.check_in, -2)}`}>← Oda takvimi</Link></p>
        <div className="box"><h2>{roomNames(r, rooms)} satışa kapalı</h2><p>{stay(r.check_in, r.check_out)}{r.note && ` · ${r.note}`}</p>
          <form action={deleteReservation}><input type="hidden" name="id" value={id} /><button className="ghost">Odayı yeniden satışa aç</button></form></div>
      </>
    );
  }
  const editable = ["talep", "onayli", "iceride"].includes(r.status);
  const phone = r.customers?.phone;
  const roomSelect = (v?: string | null) => <label>Oda<select name="room_id" defaultValue={v ?? (mine.length === 1 ? mine[0] : "")}><option value="">Seçilmedi</option>{mine.map((q) => <option key={q} value={q}>{rooms.get(q)?.name}</option>)}</select></label>;
  return (
    <>
      <Flash m={sp.m} />
      <p><Link href={`/app/takvim?d=${addDays(r.check_in, -2)}`}>← Oda takvimi</Link></p>
      <div className="grid2">
        <div className="box">
          <h2 style={{ fontSize: 26 }}><Link href={`/app/misafirler/${r.customer_id}`} style={{ color: "inherit" }}>{guestName(r)}</Link> <StatusTag r={r} /></h2>
          <p style={{ margin: "4px 0 6px" }}><b>{stay(r.check_in, r.check_out)}</b> · {roomNames(r, rooms) || "oda seçilmedi"} · {people(r)}</p>
          <p className="muted" style={{ margin: "0 0 12px" }}>
            {SOURCE[r.source]}{phone && ` · ${phone}`}{r.arrival && ` · varış ${r.arrival}`}
            {r.guest_name && r.customers && r.guest_name !== r.customers.name && <><br />Formda yazdığı ad: {r.guest_name}</>}
            {r.status === "talep" && r.hold_until && <><br />{expired(r) ? `Kapora süresi ${stamp(r.hold_until)} saatinde doldu; oda yeniden satışa açık.` : `Oda ${stamp(r.hold_until)} saatine kadar tutuluyor.`}</>}
            {r.entered_at && <><br />Giriş: {stamp(r.entered_at)}</>}{r.left_at && ` · Çıkış: ${stamp(r.left_at)}`}
            {r.cancelled_by === "misafir" && <><br />Misafir kendisi iptal etti.</>}{r.cancelled_by === "sure" && <><br />Kapora süresinde gelmediği için kendiliğinden düştü.</>}
            {x && (x.stays > 0 || x.noshows > 0) && <><br />Geçmişi: {x.stays} konaklama, {x.nights} gece{x.noshows > 0 && `, ${x.noshows} kez gelmedi`}.</>}
            {r.note && <><br />Not: {r.note}</>}
          </p>
          <div className="btns" style={{ alignItems: "center" }}>
            <StatusButtons r={r} back={here} />
            {r.status === "talep" && Number(r.deposit) > 0 && <WaButton phone={phone} text={depositText(inn.name, r, inn.deposit_note, site)} label="Kapora iste" />}
            {r.status === "onayli" && <WaButton phone={phone} text={arrivalText(inn.name, r, inn.check_in_time, site)} label="Varış mesajı" />}
            {r.status === "cikti" && <WaButton phone={phone} text={thanksText(inn.name, r)} label="Teşekkür mesajı" />}
          </div>
          {(r.status === "talep" || r.status === "onayli") && <><p className="muted" style={{ marginBottom: 4 }}>Misafirin kendi sayfası (kimlik bilgisi, yol tarifi, iptal):</p><CopyLink url={`${site}/d/${r.token}`} /></>}
        </div>

        <div className="box" id="cikis">
          <h2>Hesap</h2>
          <ul className="list">
            <li><span>Konaklama, {nights(r.check_in, r.check_out)} gece</span><b>{tl(r.price)}</b></li>
            {(chs ?? []).map((c) => <li key={c.id}><span>{c.label}</span><span><b>{tl(c.amount)}</b> <form action={deleteCharge} className="inline"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>)}
            {(pays ?? []).map((p) => <li key={p.id}><span className="muted">{fdate(p.date)} · {PAYKIND[p.kind]} · {p.method}</span><span><b>{p.kind === "iade" ? "+" : "−"}{tl(p.amount)}</b> <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span></li>)}
            {["talep", "onayli", "iceride", "cikti"].includes(r.status) && <li className="sum"><span>{left >= 0 ? "Kalan" : "Fazla ödenen"}</span><b style={{ color: left > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(left))}</b></li>}
          </ul>
          {Number(r.deposit) > 0 && ["talep", "onayli"].includes(r.status) && <p className="muted">{tl(r.deposit)} kapora istendi, {tl(kapora)} alındı.</p>}
          {r.status === "gelmedi" && kapora > 0 && <p className="note">Gelmediği için {tl(kapora)} kapora yandı. İade ettiysen aşağıdan &quot;iade&quot; olarak yaz.</p>}
          {r.status === "iptal" && kapora > 0 && (
            <div className="note">{r.keep_deposit ? `${tl(kapora)} kapora iade edilmeyecek olarak işaretli.` : `${tl(kapora)} kapora misafirin avansı olarak duruyor. İade edince "iade" yaz ya da iptal koşulun gereği yandı olarak işaretle.`}{" "}
              <form action={setKeepDeposit} className="inline"><input type="hidden" name="id" value={id} /><input type="hidden" name="keep" value={r.keep_deposit ? "0" : "1"} /><input type="hidden" name="back" value={here} /><button className="link">{r.keep_deposit ? "Geri al" : "Kapora yandı"}</button></form></div>
          )}
          {r.status === "iceride" && (
            <form action={checkOut} className="btns out">
              <input type="hidden" name="id" value={id} />
              {left > 0 && <label style={{ margin: 0 }}>Kalan {tl(left)}<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option><option value="Borç">Borca yaz</option></select></label>}
              <button>{left > 0 ? "Tahsil et ve çıkış yap" : "Çıkış yap"}</button>
              {r.check_out > today() && <span className="muted">Erken çıkışta kalan geceler yeniden satışa açılır, tutar değişmez.</span>}
            </form>
          )}
          <details style={{ marginTop: 10 }}><summary className="more">Ekstra ekle (minibar, transfer, ek yatak...)</summary>
            <form action={addCharge} className="grid" style={{ marginTop: 8 }} key={"c" + (chs ?? []).length}><input type="hidden" name="reservation_id" value={id} /><label>Ne için<input name="label" required maxLength={80} /></label><label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required /></label><button className="ghost">Hesaba yaz</button></form>
          </details>
          <details open={r.status === "iptal" && kapora > 0}><summary className="more">Ödeme, kapora ya da iade yaz</summary>
            <form action={addPayment} className="grid" style={{ marginTop: 8 }} key={"p" + (pays ?? []).length + r.status}>
              <input type="hidden" name="customer_id" value={r.customer_id ?? ""} /><input type="hidden" name="reservation_id" value={id} /><input type="hidden" name="back" value={here} />
              <label>Tür<select name="kind" defaultValue={["iptal", "gelmedi"].includes(r.status) || left < 0 ? "iade" : ["talep", "onayli"].includes(r.status) && kapora < Number(r.deposit) ? "kapora" : "odeme"}><option value="odeme">Ödeme</option><option value="kapora">Kapora</option><option value="iade">Misafire iade</option></select></label>
              <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required /></label>
              <label>Yöntem<select name="method" defaultValue="Havale"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
              <button className="ghost">Kaydet</button>
            </form>
          </details>
        </div>
      </div>

      <div className="box">
        <h2>Konaklayanlar <span className="muted">{guests.length} / {r.adults + r.children}</span></h2>
        {missing > 0 && ["onayli", "iceride"].includes(r.status) && <p className={r.status === "iceride" ? "note warn" : "note"}>{missing} kişinin kimlik bilgisi eksik. {r.status === "onayli" ? "Misafir kendi sayfasından yazabilir ya da sen ekleyebilirsin." : "Geldikleri an KBS'ye bildirilmeleri gerekir."}</p>}
        {guests.map((g) => (
          <details key={g.id + JSON.stringify(g)} className="line">
            <summary><b>{g.name}</b> <span className="muted">{g.room_id && `${rooms.get(g.room_id)?.name} · `}{g.nationality} · {g.doc_no ? "belge no var" : "belge no yok"}{g.source === "online" && " · kendisi yazdı"}</span> {g.seen ? <span className="tag g">kimliği görüldü</span> : <span className="tag w">kimliği görülmedi</span>} {g.kbs_in_at && <span className="tag g">KBS girişi {stamp(g.kbs_in_at)}</span>}</summary>
            <form action={saveGuest} style={{ marginTop: 10 }}>
              <input type="hidden" name="id" value={g.id} /><input type="hidden" name="reservation_id" value={id} />
              <GuestFields g={g} />{roomSelect(g.room_id)}
              <label className="check"><input type="checkbox" name="seen" defaultChecked={g.seen} /><span>Kimlik belgesini gördüm, bilgiler doğru</span></label>
              <button className="ghost">Kaydet</button>
            </form>
            <form action={deleteGuest}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="back" value={here} /><button className="danger">Bu kişiyi sil</button></form>
          </details>
        ))}
        {["onayli", "iceride", "cikti"].includes(r.status) && (
          <details open={missing > 0 && r.status === "iceride"} style={{ marginTop: 12 }} key={"g" + guests.length}>
            <summary className="more">Konaklayan ekle</summary>
            <form action={saveGuest} style={{ marginTop: 10 }}>
              <input type="hidden" name="reservation_id" value={id} />
              <GuestFields />{roomSelect()}
              <label className="check"><input type="checkbox" name="seen" /><span>Kimlik belgesini gördüm, bilgiler doğru</span></label>
              <button>Ekle</button>
            </form>
          </details>
        )}
        <p className="muted">Kimliğin fotoğrafını ya da fotokopisini alma; KVKK Kurulu&apos;nun 2025/2120 sayılı ilke kararı bunu hukuka aykırı sayıyor. Belgeyi görüp bilgiyi yazman yeterli.</p>
      </div>

      {editable && (
        <div className="box" id="degistir">
          <h2>Tarihi, odayı veya tutarı değiştir</h2>
          <form className="grid" key={`q${a}${b}${adults}${children}`} style={{ marginBottom: 12 }}>
            <label>Giriş<input type="date" name="in" defaultValue={a} required /></label><label>Çıkış<input type="date" name="out" defaultValue={b} required /></label>
            <label>Yetişkin<input type="number" name="y" min={1} max={99} defaultValue={adults} required /></label><label>Çocuk<input type="number" name="k" min={0} max={99} defaultValue={children} /></label>
            <button className="ghost">Boşluğa ve fiyata bak</button>
          </form>
          <form action={editReservation} key={JSON.stringify([a, b, adults, children, r, sp.m])}>
            <input type="hidden" name="id" value={id} /><input type="hidden" name="in" value={a} /><input type="hidden" name="out" value={b} /><input type="hidden" name="adults" value={adults} /><input type="hidden" name="children" value={children} />
            {moved && <p className="note">Yeni tarih: <b>{stay(a, b)}</b>. Kaydedince geçerli olur.</p>}
            <RoomPicker rooms={[...rooms.values()].filter((q) => q.active || mine.includes(q.id)).map((q) => ({ id: q.id, name: q.name, kind: q.kind, capacity: q.capacity, clean: q.clean, price: Number(quote.get(q.id)?.price ?? 0), free: quote.get(q.id)?.free ?? false }))}
              people={adults + children} nights={nights(a, b)} picked={mine} price={moved ? undefined : Number(r.price)} deposit={Number(r.deposit)} />
            <div className="fields"><label>Tahmini varış<input name="arrival" maxLength={60} defaultValue={r.arrival ?? ""} /></label><label>Not<input name="note" maxLength={300} defaultValue={r.note ?? ""} /></label></div>
            <button className="ghost">Değişikliği kaydet</button>
          </form>
        </div>
      )}
      <form action={deleteReservation}><input type="hidden" name="id" value={id} /><input type="hidden" name="back" value="/app/takvim" /><button className="danger">Rezervasyonu tamamen sil</button> <span className="muted">Konaklayan kayıtları da silinir. İptal için yukarıdaki düğmeyi kullan.</span></form>
    </>
  );
}
