import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCenter } from "@/lib/center";
import { ATTEND, ENROLL, age, fdate, tl, today } from "@/lib/util";
import {
  addPayment, createPlan, deleteInstallment, deletePayment, deleteStudent, enroll, setStudentStatus, updateStudent,
} from "../../actions";
import Flash from "../../Flash";
import { EnrollButtons, Tag, WaButton, msg } from "../../parts";

type Inst = { id: string; due_date: string; amount: number; note: string | null };

export default async function Ogrenci({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, center } = await requireCenter();
  const t = today();
  const [{ data: s }, { data: enr }, { data: groups }, { data: att }, { data: inst }, { data: pays }] = await Promise.all([
    supabase.from("students").select("*").eq("id", id).maybeSingle(),
    supabase.from("enrollments").select("id,group_id,status,monthly_fee").eq("student_id", id).order("created_at"),
    supabase.from("groups").select("id,name,active,monthly_fee").order("name"),
    supabase.from("attendance").select("date,status,group_id").eq("student_id", id).order("date", { ascending: false }),
    supabase.from("installments").select("id,due_date,amount,note").eq("student_id", id).order("due_date"),
    supabase.from("payments").select("*").eq("student_id", id).order("date", { ascending: false }),
  ]);
  if (!s) notFound();
  const here = `/app/ogrenciler/${id}`;
  const gname = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const list = enr ?? [];
  const inGroups = new Set(list.filter((e) => e.status !== "ayrildi").map((e) => e.group_id));
  const freeGroups = (groups ?? []).filter((g) => g.active && !inGroups.has(g.id));
  const monthlyTotal = list.filter((e) => e.status === "aktif").reduce((a, e) => a + Number(e.monthly_fee), 0);
  const a = att ?? [];
  const present = a.filter((x) => x.status === "var" || x.status === "gec").length;
  const absent = a.filter((x) => x.status === "yok").length;
  const paid = (pays ?? []).reduce((x, p) => x + Number(p.amount), 0);
  // Ödemeleri en eski taksitten başlayarak dağıt
  let pool = paid;
  const rows = ((inst ?? []) as Inst[]).map((i) => {
    const amt = Number(i.amount);
    const cover = Math.min(pool, amt);
    pool -= cover;
    const state = cover >= amt ? ["Ödendi", "g"] : i.due_date <= t ? [cover > 0 ? `Kısmen (${tl(amt - cover)} kaldı)` : "Gecikti", "r"] : ["Bekliyor", ""];
    return { ...i, state };
  });
  const due = rows.filter((r) => r.due_date <= t).reduce((x, r) => x + Number(r.amount), 0);
  const bal = due - paid;
  const yas = age(s.birth_date);
  const ym = t.slice(0, 7);

  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/ogrenciler">← Öğrenciler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>
          {s.name}{s.grade && <span className="muted" style={{ fontSize: 18 }}> · {s.grade}</span>}{yas != null && <span className="muted" style={{ fontSize: 18 }}> · {yas} yaş</span>}
          {s.status !== "aktif" && <span className="tag" style={{ marginLeft: 8, fontSize: 13 }}>{s.status === "aday" ? "aday" : "ayrıldı"}</span>}
        </h1>
        <div className="btns">
          <WaButton phone={s.parent_phone} text={`Merhaba ${(s.parent_name ?? "").split(" ")[0] || "Sayın Veli"}, `} label="Veliye WhatsApp" />
          {bal > 0 && <WaButton phone={s.parent_phone} text={msg.debt(center.name, s.parent_name, s.name, bal)} label="Ödeme hatırlat" />}
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Devam</span><b>{a.length ? `%${Math.round((present / a.length) * 100)}` : "–"}</b></div>
        <div className="kpi"><span>Devamsızlık</span><b>{absent} ders</b></div>
        <div className="kpi"><span>Toplam ödenen</span><b>{tl(paid)}</b></div>
        <div className="kpi"><span>{bal > 0 ? "Gecikmiş borç" : "Avans"}</span><b style={{ color: bal > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(bal))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Gruplar</h2>
          <ul className="list">
            {list.map((e) => (
              <li key={e.id} style={{ flexWrap: "wrap", opacity: e.status === "ayrildi" ? 0.55 : 1 }}>
                <span><Link href={`/app/gruplar/${e.group_id}`}>{gname.get(e.group_id)}</Link> <span className="muted">· {tl(e.monthly_fee)}/ay</span> <Tag map={ENROLL} value={e.status} /></span>
                <EnrollButtons id={e.id} status={e.status} back={here} />
              </li>
            ))}
            {!list.length && <li className="muted">Henüz bir gruba kayıtlı değil</li>}
          </ul>
          {freeGroups.length > 0 && (
            <form action={enroll} className="grid" style={{ marginTop: 12 }}>
              <input type="hidden" name="student_id" value={id} />
              <input type="hidden" name="back" value={here} />
              <label>Gruba ekle<select name="group_id">{freeGroups.map((g) => <option key={g.id} value={g.id}>{g.name} · {tl(g.monthly_fee)}</option>)}</select></label>
              <button className="ghost">Kaydet</button>
            </form>
          )}
        </div>
        <div className="box">
          <h2>Taksitler</h2>
          <ul className="list">
            {rows.map((r) => (
              <li key={r.id}>
                <span>{fdate(r.due_date)} · {r.note ?? "Taksit"}</span>
                <span><b>{tl(r.amount)}</b> <span className={`tag ${r.state[1]}`}>{r.state[0]}</span>
                  <form action={deleteInstallment} className="inline"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>
                </span>
              </li>
            ))}
            {!rows.length && <li className="muted">Taksit planı yok</li>}
          </ul>
          <details style={{ marginTop: 12 }} open={!rows.length}>
            <summary className="link" style={{ cursor: "pointer" }}>+ Taksit planı oluştur</summary>
            <form action={createPlan} className="grid" style={{ marginTop: 8 }}>
              <input type="hidden" name="student_id" value={id} />
              <input type="hidden" name="back" value={here} />
              <label>Aylık tutar (₺)<input type="number" name="amount" min={1} required defaultValue={monthlyTotal || undefined} /></label>
              <label>Taksit sayısı<input type="number" name="count" min={1} max={24} required defaultValue={9} /></label>
              <label>İlk ay<input type="month" name="first" required defaultValue={ym} /></label>
              <label>Ayın kaçı<input type="number" name="day" min={1} max={31} required defaultValue={5} /></label>
              <label>Açıklama<input name="note" placeholder="Aylık ücret" /></label>
              <button className="ghost">Oluştur</button>
            </form>
          </details>
        </div>
        <div className="box">
          <h2>Ödemeler</h2>
          <form action={addPayment} className="grid">
            <input type="hidden" name="student_id" value={id} />
            <input type="hidden" name="back" value={here} />
            <label>Tutar (₺)<input type="number" name="amount" min={1} required defaultValue={bal > 0 ? bal : undefined} /></label>
            <label>Yöntem<select name="method"><option>Nakit</option><option>Kart</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={t} /></label>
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
          <h2>Devam durumu</h2>
          <ul className="list">
            {a.slice(0, 15).map((x) => (
              <li key={x.date + x.group_id}>
                <span>{fdate(x.date, true)} <span className="muted">· {gname.get(x.group_id)}</span></span>
                <Tag map={ATTEND} value={x.status} />
              </li>
            ))}
            {!a.length && <li className="muted">Henüz yoklama kaydı yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Bilgiler</h2>
          <form action={updateStudent}>
            <input type="hidden" name="id" value={id} />
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 10 }}>
              <label>Ad soyad<input name="name" defaultValue={s.name} required /></label>
              <label>Sınıf / seviye<input name="grade" defaultValue={s.grade ?? ""} /></label>
              <label>Okulu<input name="school" defaultValue={s.school ?? ""} /></label>
              <label>Doğum tarihi<input name="birth_date" type="date" defaultValue={s.birth_date ?? ""} /></label>
              <label>Veli adı<input name="parent_name" defaultValue={s.parent_name ?? ""} /></label>
              <label>Veli telefonu<input name="parent_phone" type="tel" defaultValue={s.parent_phone ?? ""} /></label>
              <label>Öğrenci telefonu<input name="phone" type="tel" defaultValue={s.phone ?? ""} /></label>
              <label>E-posta<input name="email" type="email" defaultValue={s.email ?? ""} /></label>
            </div>
            <label>İdari not<input name="note" defaultValue={s.note ?? ""} /></label>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>
            Veli onayı: {s.consent_at ? new Date(s.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "kayıtlı değil"}
            {s.source === "online" && " (online ön kayıt formundan)"}
          </p>
          <div className="btns">
            {(["aktif", "aday", "ayrildi"] as const).filter((x) => x !== s.status).map((x) => (
              <form key={x} action={setStudentStatus} className="inline">
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="status" value={x} />
                <button className={x === "ayrildi" ? "danger" : "link"}>{x === "aktif" ? "Aktif yap" : x === "aday" ? "Aday yap" : "Kurumdan ayrıldı"}</button>
              </form>
            ))}
          </div>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Veli talep ederse öğrencinin tüm verilerini kendisine verebilir (m.11) veya silme talebinde tamamen silebilirsin. Silme, deneme süresi dolmuş olsa da yapılabilir.</p>
        <div className="btns" style={{ alignItems: "end" }}>
          <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
          <form action={deleteStudent} className="btns" style={{ alignItems: "end" }}>
            <input type="hidden" name="id" value={id} />
            <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
            <button className="danger">Öğrenciyi ve tüm kayıtlarını kalıcı sil</button>
          </form>
        </div>
      </div>
    </>
  );
}
