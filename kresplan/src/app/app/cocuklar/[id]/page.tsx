import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchool, type Klass, type Summary } from "@/lib/school";
import { ATT, CHILD, RELATIONS, age, fdate, monthName, spread, tl, today } from "@/lib/util";
import {
  addExtra, addPayment, deleteChild, deleteDue, deleteGuardian, deleteHealth, deletePayment, renewLink, saveGuardian, saveHealth, setChildStatus,
  setFee, setPrimaryGuardian, updateChild,
} from "../../actions";
import Flash from "../../Flash";
import { Tag, WaButton, dayParts, msg, siteUrl, type Att } from "../../parts";

type Guardian = { id: string; name: string; relation: string; phone: string | null; email: string | null; can_pickup: boolean };

function GuardianForm({ child, g }: { child: string; g?: Guardian }) {
  return (
    <form action={saveGuardian}>
      <input type="hidden" name="child_id" value={child} />
      {g && <input type="hidden" name="id" value={g.id} />}
      <div className="fields">
        <label>Ad soyad<input name="name" required minLength={2} maxLength={100} defaultValue={g?.name} /></label>
        <label>Yakınlığı<select name="relation" defaultValue={g?.relation}>{[...new Set([...(g ? [g.relation] : []), ...RELATIONS])].map((r) => <option key={r}>{r}</option>)}</select></label>
        <label>Telefon<input name="phone" type="tel" maxLength={30} defaultValue={g?.phone ?? ""} /></label>
        <label>E-posta<input name="email" type="email" maxLength={120} defaultValue={g?.email ?? ""} /></label>
      </div>
      <label className="check"><input type="checkbox" name="can_pickup" defaultChecked={g?.can_pickup ?? true} /><span>Çocuğu teslim alabilir</span></label>
      <button className="ghost">{g ? "Kaydet" : "Kişiyi ekle"}</button>
    </form>
  );
}

export default async function Cocuk({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, school, office, owner, care } = await requireSchool();
  const t = today(), month = t.slice(0, 8) + "01";
  const [{ data: c }, { data: sum }, { data: cls }, { data: gs }, { data: att }, { data: health }, { data: fee }, { data: dues }, { data: pays }, { data: link }] = await Promise.all([
    supabase.from("children").select("*").eq("id", id).maybeSingle(),
    supabase.from("child_summary").select("*").eq("child_id", id).maybeSingle(),
    supabase.from("classes").select("*").order("sort").order("name"),
    supabase.from("guardians").select("*").eq("child_id", id).order("sort").order("created_at"),
    supabase.from("attendance").select("*").eq("child_id", id).order("date", { ascending: false }).limit(31),
    supabase.from("child_health").select("*").eq("child_id", id).maybeSingle(),
    supabase.from("fee_plans").select("monthly_fee").eq("child_id", id).maybeSingle(),
    supabase.from("dues").select("*").eq("child_id", id).order("due_date").order("created_at"),
    supabase.from("payments").select("*").eq("child_id", id).order("date", { ascending: false }),
    supabase.from("child_links").select("token").eq("child_id", id).maybeSingle(),
  ]);
  if (!c) notFound();
  const x = sum as Summary | null;
  const here = `/app/cocuklar/${id}`;
  const classes = (cls ?? []) as Klass[];
  const k = classes.find((z) => z.id === c.class_id);
  const G = (gs ?? []) as Guardian[], main = G[0];
  const A = (att ?? []) as Att[], ay = A.filter((a) => a.date >= month && a.date <= t);
  const overdue = Number(x?.overdue ?? 0), balance = Number(x?.balance ?? 0);
  const rows = spread((dues ?? []) as { id: string; due_date: string; amount: number; kind: string; period: string; note: string | null }[], Number(x?.paid ?? 0)).reverse();
  const url = link ? `${await siteUrl()}/v/${link.token}` : "";
  const when = (d: string | null) => (d ? new Date(d).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "yok");

  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/cocuklar">← Çocuklar</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{c.name} <span className="muted" style={{ fontSize: 18 }}>{[k?.name, age(c.birth_date)].filter(Boolean).map((v) => `· ${v}`).join(" ")}</span> <Tag map={CHILD} value={c.status} /></h1>
        <div className="btns">
          {c.status === "aktif" && <Link className="btn" href={`/app/gun/${id}`}>Bugünün raporu</Link>}
          <WaButton phone={main?.phone} text={c.status === "aday" ? msg.hello(school.name, main?.name ?? null, c.name) : `Merhaba ${main?.name.split(" ")[0] ?? ""}, `} label="Veliye yaz" />
        </div>
      </div>
      {health?.allergies && <div className="alert"><b>Alerji:</b> {health.allergies}</div>}
      {office && c.status === "aday" && (
        <div className="note">
          <p style={{ marginTop: 0 }}>Veli online ön kayıt yaptırdı{k ? ` (${k.name})` : ""}. Görüştükten sonra kaydı kesinleştir; sınıfı ve ücreti aşağıdan değiştirebilirsin.</p>
          <div className="btns" style={{ alignItems: "end" }}>
            <form action={setChildStatus} className="btns" style={{ alignItems: "end" }}>
              <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="aktif" />
              <label style={{ margin: 0 }}>Okula başlama<input type="date" name="start_date" defaultValue={t} required /></label>
              <button>Kaydı kesinleştir</button>
            </form>
            <form action={setChildStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="ayrildi" /><button className="danger">Vazgeçti</button></form>
          </div>
        </div>
      )}
      <div className="kpis">
        <div className="kpi"><span>{monthName(month)} · geldiği gün</span><b>{ay.filter((a) => a.status === "geldi").length}</b><span>{ay.filter((a) => a.status !== "geldi").length} gün gelmedi</span></div>
        {office && <>
          <div className="kpi"><span>Aylık ücret</span><b>{tl(fee?.monthly_fee)}</b></div>
          <div className="kpi"><span>{balance >= 0 ? "Kalan borç" : "Fazla ödeme"}</span><b>{tl(Math.abs(balance))}</b>{overdue > 0 && <span style={{ color: "var(--bad)" }}>{tl(overdue)} gecikti</span>}</div>
        </>}
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Veliler ve teslim alabilecekler</h2>
          {G.map((g, i) => (
            <details key={g.id + JSON.stringify(g)} className="item">
              <summary><b>{g.name}</b> <span className="muted">· {g.relation}{g.phone ? ` · ${g.phone}` : ""}</span> {i === 0 && <span className="tag">mesaj alır</span>} {g.can_pickup ? <span className="tag g">teslim alabilir</span> : <span className="tag r">teslim alamaz</span>}</summary>
              {office ? <>
                <GuardianForm child={id} g={g} />
                <div className="btns" style={{ marginTop: 8 }}>
                  {i > 0 && <form action={setPrimaryGuardian}><input type="hidden" name="child_id" value={id} /><input type="hidden" name="id" value={g.id} /><button className="link">Mesajlar buna gitsin</button></form>}
                  {G.length > 1 && <form action={deleteGuardian}><input type="hidden" name="child_id" value={id} /><input type="hidden" name="id" value={g.id} /><button className="danger">Kişiyi sil</button></form>}
                </div>
              </> : g.phone && <a href={`tel:${g.phone.replace(/[^0-9+]/g, "")}`}>{g.phone} ara</a>}
            </details>
          ))}
          {office && <details className="item" key={G.length} open={!G.length}><summary className="link">+ Kişi ekle</summary><GuardianForm child={id} /></details>}
        </div>
        <div className="box">
          <h2>Son günler</h2>
          <ul className="list" style={{ maxHeight: 320, overflowY: "auto" }}>
            {A.map((a) => (
              <li key={a.id}><span>{a.status === "geldi" ? <Link href={`/app/gun/${id}?d=${a.date}`}>{fdate(a.date, true)}</Link> : fdate(a.date, true)} <span className="muted">{[...dayParts(a), a.note].filter(Boolean).map((v) => `· ${v}`).join(" ")}</span></span><Tag map={ATT} value={a.status} /></li>
            ))}
            {!A.length && <li className="muted">Henüz yoklama kaydı yok</li>}
          </ul>
        </div>
        {care && (
          <div className="box">
            <h2>Sağlık bilgisi</h2>
            <p className="muted">Özel nitelikli veri: yalnızca kurucu/müdür ve çocuğun öğretmeni görür. Sadece güvenli bakım için gerekeni yaz.</p>
            <form action={saveHealth} key={health?.updated_at ?? "yeni"}>
              <input type="hidden" name="child_id" value={id} />
              <label>Alerjiler<input name="allergies" maxLength={500} defaultValue={health?.allergies ?? ""} placeholder="Ör. fıstık, inek sütü" /></label>
              <label>Düzenli ilaç<input name="medication" maxLength={500} defaultValue={health?.medication ?? ""} /></label>
              <label>Acil durumda<input name="emergency" maxLength={500} defaultValue={health?.emergency ?? ""} placeholder="Ör. önce anneyi ara" /></label>
              <label className="check"><input type="checkbox" name="consent" required defaultChecked={!!health} /><span>Velinin sağlık verisi için ayrı ve yazılı açık rızası alındı{health && ` (${when(health.consent_at)})`}</span></label>
              <button className="ghost">Sağlık bilgisini kaydet</button>
            </form>
            {health && <form action={deleteHealth}><input type="hidden" name="child_id" value={id} /><button className="danger">Rıza geri alındı, sağlık bilgisini sil</button></form>}
          </div>
        )}
        {office && <>
          <div className="box">
            <h2>Aidat ve ek ücretler</h2>
            <form action={setFee} className="btns" style={{ alignItems: "end", marginBottom: 10 }}>
              <input type="hidden" name="child_id" value={id} />
              <label style={{ margin: 0, flex: "1 1 160px" }}>Bu çocuğun aylık ücreti (₺)<input type="number" name="monthly_fee" min={0} step="0.01" key={fee?.monthly_fee} defaultValue={Number(fee?.monthly_fee ?? 0)} required /></label>
              <button className="ghost">Ücreti kaydet</button>
            </form>
            <ul className="list" style={{ maxHeight: 300, overflowY: "auto" }}>
              {rows.map((r) => (
                <li key={r.id}>
                  <span>{r.kind === "aidat" ? `${monthName(r.period)} aidatı` : r.note} <span className="muted">· son gün {fdate(r.due_date)}</span></span>
                  <span><b>{tl(r.amount)}</b> <span className={`tag ${r.state[1]}`}>{r.state[0]}</span>
                    <form action={deleteDue} className="inline"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>
                  </span>
                </li>
              ))}
              {!rows.length && <li className="muted">Borç kaydı yok. Aidatları <Link href="/app/aidat">Aidat</Link> sayfasından topluca oluştur.</li>}
            </ul>
            <details style={{ marginTop: 12 }}>
              <summary className="link" style={{ cursor: "pointer" }}>+ Ek ücret ekle (servis, gezi, kırtasiye)</summary>
              <form action={addExtra} className="grid" style={{ marginTop: 8 }}>
                <input type="hidden" name="child_id" value={id} />
                <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required /></label>
                <label>Son ödeme<input type="date" name="due_date" required defaultValue={t} /></label>
                <label>Açıklama<input name="note" maxLength={120} placeholder="Ör. servis, Aralık" /></label>
                <button className="ghost">Ekle</button>
              </form>
            </details>
          </div>
          <div className="box">
            <h2>Ödemeler</h2>
            <form action={addPayment} className="grid">
              <input type="hidden" name="child_id" value={id} /><input type="hidden" name="back" value={here} />
              <label>Tutar (₺)<input type="number" name="amount" min={1} step="0.01" required key={balance} defaultValue={balance > 0 ? balance : undefined} /></label>
              <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
              <label>Tarih<input type="date" name="date" defaultValue={t} /></label>
              <button>Ödeme al</button>
            </form>
            {overdue > 0 && <p><WaButton phone={main?.phone} text={msg.debt(school.name, main?.name ?? null, c.name, overdue)} label="Gecikeni hatırlat" /></p>}
            <ul className="list" style={{ marginTop: 10 }}>
              {(pays ?? []).map((p) => (
                <li key={p.id}><span>{fdate(p.date)} · {p.method}</span>
                  <span><b>{tl(p.amount)}</b><form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></span>
                </li>
              ))}
            </ul>
          </div>
          {c.status === "aktif" && <div className="box">
            <h2>Velinin sayfası</h2>
            <p className="muted">Veli bu bağlantıdan yoklamayı, gün raporunu, duyuruları ve aidatı görür. Şifre istemez; yalnızca velisine gönder. Teslim listesi ve sağlık bilgisi bu sayfada yer almaz.</p>
            {url && <div className="btns" style={{ alignItems: "center" }}>
              <WaButton phone={main?.phone} text={msg.link(school.name, main?.name ?? null, c.name, url)} label="WhatsApp ile gönder" />
              <a className="btn ghost" href={url} target="_blank" rel="noopener noreferrer">Aç</a>
              <form action={renewLink} className="inline"><input type="hidden" name="child_id" value={id} /><button className="link">Bağlantıyı yenile</button></form>
            </div>}
          </div>}
          <div className="box">
            <h2>Bilgiler</h2>
            <form action={updateChild} key={JSON.stringify(c)}>
              <input type="hidden" name="id" value={id} />
              <div className="fields">
                <label>Ad soyad<input name="name" defaultValue={c.name} required minLength={2} maxLength={100} /></label>
                <label>Sınıf<select name="class_id" defaultValue={c.class_id ?? ""}><option value="">Seçilmedi</option>{classes.filter((z) => z.active || z.id === c.class_id).map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
                <label>Doğum tarihi<input name="birth_date" type="date" defaultValue={c.birth_date ?? ""} /></label>
                <label>Başlama tarihi<input name="start_date" type="date" defaultValue={c.start_date} required /></label>
              </div>
              <label>İdari not<input name="note" maxLength={500} defaultValue={c.note ?? ""} placeholder="Sağlık bilgisi yazma" /></label>
              <label className="check"><input type="checkbox" name="consent" defaultChecked={!!c.consent_at} /><span>Veli aydınlatıldı, WhatsApp bilgilendirme izni var</span></label>
              <label className="check"><input type="checkbox" name="photo" defaultChecked={!!c.photo_consent_at} /><span>Veli, fotoğraf/video paylaşımına ayrıca izin verdi</span></label>
              <button className="ghost">Kaydet</button>
            </form>
            <p className="muted">İletişim izni: {when(c.consent_at)}{c.source === "online" && " (online formdan)"} · Fotoğraf izni: {when(c.photo_consent_at)}</p>
            <div className="btns">
              {(["aktif", "mezun", "ayrildi"] as const).filter((z) => z !== c.status && c.status !== "aday").map((z) => (
                <form key={z} action={setChildStatus} className="inline">
                  <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={z} />
                  <button className={z === "ayrildi" ? "danger" : "link"}>{z === "aktif" ? "Aktif yap" : z === "mezun" ? "Mezun yap" : "Okuldan ayrıldı"}</button>
                </form>
              ))}
            </div>
          </div>
        </>}
      </div>
      {office && (
        <div className="box">
          <h2>KVKK işlemleri</h2>
          <p className="muted">Veli isterse çocuğunun verilerini verebilir (m.11) veya silme talebinde tamamen silebilirsin. Silmeden önce mevzuat gereği saklaman gereken kayıtları kontrol et. Kalıcı silmeyi yalnızca okul sahibi yapar; deneme süresi dolmuş olsa da çalışır.</p>
          <div className="btns" style={{ alignItems: "end" }}>
            <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
            {owner && (
              <form action={deleteChild} className="btns" style={{ alignItems: "end" }}>
                <input type="hidden" name="id" value={id} />
                <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
                <button className="danger">Çocuğu ve tüm kayıtlarını kalıcı sil</button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
