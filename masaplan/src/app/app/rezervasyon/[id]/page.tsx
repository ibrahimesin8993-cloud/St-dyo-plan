import Link from "next/link";
import { notFound } from "next/navigation";
import { RES, requireRestaurant, siteUrl, type Reservation, type Stats, type Table } from "@/lib/rest";
import { OCCASION, PAYKIND, SOURCE, fdate, localTime, net, serviceMinute, tl } from "@/lib/util";
import { addPayment, closeTable, deleteReservation, editReservation } from "../../actions";
import CopyLink from "../../ayarlar/CopyLink";
import Flash from "../../Flash";
import { StatusButtons, StatusTag, WaButton, confirmText, depositText, guest, lateText, tableNames } from "../../parts";
import ReservationForm from "../../ReservationForm";

export default async function Rezervasyon({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, rest } = await requireRestaurant();
  const { data } = await supabase.from("reservations").select(RES).eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as Reservation;
  const [{ data: tbs }, { data: pays }, { data: others }, { data: st }, site] = await Promise.all([
    supabase.from("tables").select("*").order("sort").order("name"),
    supabase.from("payments").select("*").eq("reservation_id", id).order("date"),
    supabase.from("reservations").select("id,starts_at,ends_at,reservation_tables(table_id)").eq("day", r.day).neq("id", id).in("status", ["talep", "planli", "oturdu"]),
    r.customer_id ? supabase.from("customer_stats").select("*").eq("customer_id", r.customer_id).maybeSingle() : Promise.resolve({ data: null }),
    siteUrl(),
  ]);
  const tables = new Map(((tbs ?? []) as Table[]).map((t) => [t.id, t])), here = `/app/rezervasyon/${id}`, mine = r.reservation_tables.map((t) => t.table_id);
  const s = st as Stats | null, late = r.status === "planli" && new Date(r.starts_at).getTime() < Date.now();
  const paid = net(pays ?? []), kapora = net((pays ?? []).filter((p) => p.kind !== "hesap"));
  const editable = ["talep", "planli", "oturdu"].includes(r.status);
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/masa-plani?d=${r.day}`}>← Masa planı</Link></p>
      <div className="grid2">
        <div className="box">
          <h2 style={{ fontSize: 26 }}>{r.customer_id ? <Link href={`/app/misafirler/${r.customer_id}`} style={{ color: "inherit" }}>{guest(r)}</Link> : guest(r)} <StatusTag status={r.status} /></h2>
          <p style={{ margin: "4px 0 6px" }}>{fdate(r.day, true)} · {localTime(r.starts_at)}–{localTime(r.ends_at)} · <b>{r.party} kişi</b> · {tableNames(r, tables) || "masa seçilmedi"}</p>
          <p className="muted" style={{ margin: "0 0 12px" }}>
            {SOURCE[r.source]}{r.area && ` · ${r.area} istedi`}{r.occasion && ` · ${OCCASION[r.occasion]}`}{r.customers?.phone && ` · ${r.customers.phone}`}
            {r.guest_name && r.customers && r.guest_name !== r.customers.name && <><br />Formda yazdığı ad: {r.guest_name}</>}
            {r.confirmed_at && <><br />Misafir geleceğini bildirdi.</>}{r.cancelled_by === "misafir" && <><br />Misafir kendisi iptal etti.</>}
            {s && <><br />Geçmişi: {s.visits} kez geldi, {s.noshows} kez gelmedi.</>}
            {r.note && <><br />Not: {r.note}</>}
          </p>
          <div className="btns" style={{ alignItems: "center" }}>
            <StatusButtons r={r} back={here} close={false} />
            {r.status === "talep" && Number(r.deposit) > 0 && <WaButton phone={r.customers?.phone} text={depositText(rest.name, r, rest.deposit_note, site)} label="Kapora iste" />}
            {r.status === "planli" && (late ? <WaButton phone={r.customers?.phone} text={lateText(rest.name, r)} label="Yolda mısınız?" /> : <WaButton phone={r.customers?.phone} text={confirmText(rest.name, r, site)} label="Teyit iste" />)}
          </div>
          {(r.status === "talep" || r.status === "planli") && <><p className="muted" style={{ marginBottom: 4 }}>Misafirin kendi sayfası (teyit ve iptal):</p><CopyLink url={`${site}/d/${r.token}`} /></>}
        </div>
        {r.status === "oturdu" && (
          <div className="box">
            <h2>Masa kalktı</h2>
            <form action={closeTable}>
              <input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={here} />
              <div className="fields">
                <label>Hesap tutarı (₺, isteğe bağlı)<input type="number" name="total" min={0} step="0.01" /></label>
                {r.customer_id && <label>Ödeme<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option><option value="Cari">Cari (sonra ödeyecek)</option></select></label>}
              </div>
              {kapora > 0 && <p className="note">Alınan {tl(kapora)} kapora hesaptan düşülür, yalnızca kalanı tahsilat olarak yazılır.</p>}
              <button>Masayı boşalt</button>
            </form>
            <p className="muted">Bu kayıt yalnızca takibin içindir, adisyon ya da fiş yerine geçmez.</p>
          </div>
        )}
        {r.customer_id && (
          <div className="box">
            <h2>Kapora ve ödeme</h2>
            <p className="muted" style={{ marginTop: -4 }}>
              {Number(r.deposit) > 0 ? `${tl(r.deposit)} kapora istendi, ${tl(kapora)} alındı.` : kapora > 0 ? `${tl(kapora)} kapora alındı.` : "Kapora istenmedi."}{r.total != null && ` Hesap ${tl(r.total)}, ödenen ${tl(paid)}.`}
              {r.status === "gelmedi" && kapora > 0 && " Misafir gelmediği için kapora yandı."}{r.status === "iptal" && kapora > 0 && " İade ettiğinde aşağıdan \"iade\" olarak yaz."}
            </p>
            <form action={addPayment} key={(pays ?? []).length}>
              <input type="hidden" name="customer_id" value={r.customer_id} /><input type="hidden" name="reservation_id" value={id} /><input type="hidden" name="back" value={here} />
              <div className="fields" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))" }}>
                <label>Tür<select name="kind" defaultValue={r.status === "iptal" ? "iade" : r.status === "tamam" ? "hesap" : "kapora"}><option value="kapora">Kapora</option><option value="hesap">Hesap</option><option value="iade">Misafire iade</option></select></label>
                <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required defaultValue={r.status === "iptal" ? kapora || undefined : r.total != null ? Number(r.total) - paid || undefined : Number(r.deposit) - kapora > 0 ? Number(r.deposit) - kapora : undefined} /></label>
                <label>Yöntem<select name="method" defaultValue="Havale"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
              </div>
              <button className="ghost">Kaydet</button>
            </form>
            <ul className="list" style={{ marginTop: 10 }}>{(pays ?? []).map((p) => <li key={p.id}><span>{fdate(p.date)} · {PAYKIND[p.kind]} · {p.method}</span><b>{p.kind === "iade" && "−"}{tl(p.amount)}</b></li>)}</ul>
          </div>
        )}
      </div>
      {editable && (
        <div className="box">
          <h2>Saati, kişi sayısını veya masayı değiştir</h2>
          <ReservationForm key={JSON.stringify([r.starts_at, r.ends_at, r.party, mine, r.note, r.deposit, m])} action={editReservation} day={r.day} lateUntil={Math.max(rest.open_to - 24, 0) * 60} stay={rest.stay_minutes}
            tables={[...tables.values()].filter((t) => t.active || mine.includes(t.id)).map(({ id, name, area, seats }) => ({ id, name, area, seats }))}
            busy={(others ?? []).flatMap((o) => o.reservation_tables.map((x) => ({ t: x.table_id, a: serviceMinute(r.day, o.starts_at), b: serviceMinute(r.day, o.ends_at) })))}
            initial={{ id, time: localTime(r.starts_at), party: r.party, minutes: Math.round((new Date(r.ends_at).getTime() - new Date(r.starts_at).getTime()) / 60000), tables: mine, occasion: r.occasion ?? "", note: r.note ?? "", deposit: Number(r.deposit) }} />
        </div>
      )}
      <form action={deleteReservation}><input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={`/app/masa-plani?d=${r.day}`} /><button className="danger">Rezervasyonu tamamen sil</button></form>
    </>
  );
}
