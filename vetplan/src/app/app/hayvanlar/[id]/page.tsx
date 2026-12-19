import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClinic, SPECIES, SPECIES_ICON, type Pet } from "@/lib/clinic";
import { addDays, age, fdate, localDate, localTime, tl, today } from "@/lib/util";
import { addExam, addVaccination, deleteExam, deletePet, deleteVaccination, updatePet } from "../../actions";
import Flash from "../../Flash";
import PetFields from "../../PetFields";
import { StatusTag, WaButton, vaccineText } from "../../parts";

type Exam = {
  id: string; date: string; weight: number | null; temperature: number | null;
  complaint: string | null; findings: string | null; diagnosis: string | null; treatment: string | null;
};

function WeightChart({ rows }: { rows: Exam[] }) {
  const pts = [...rows].filter((r) => r.weight != null).reverse();
  if (pts.length < 2) return null;
  const w = pts.map((r) => Number(r.weight));
  const pad = Math.max(0.2, (Math.max(...w) - Math.min(...w)) * 0.15);
  const min = Math.min(...w) - pad, max = Math.max(...w) + pad;
  const W = 600, H = 110, P = 8;
  const x = (i: number) => P + (i * (W - 2 * P)) / (pts.length - 1);
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P);
  const d = w.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <figure style={{ margin: "0 0 12px" }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="spark" role="img" aria-label="Kilo grafiği">
        <path d={d} fill="none" stroke="var(--plum)" strokeWidth={2.5} strokeLinejoin="round" />
        {w.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3.5} fill="var(--acc)"><title>{fdate(pts[i].date)}: {v} kg</title></circle>)}
      </svg>
      <figcaption className="muted">Kilo: {w[0].toLocaleString("tr-TR")} → {w[w.length - 1].toLocaleString("tr-TR")} kg</figcaption>
    </figure>
  );
}

export default async function Hayvan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m: msg } = await searchParams;
  const { supabase, clinic, vet } = await requireClinic();
  const { data: pet } = await supabase.from("pets").select("*").eq("id", id).maybeSingle();
  if (!pet) notFound();
  const p = pet as Pet;
  const empty = Promise.resolve({ data: [] as never[] });
  const [{ data: owner }, { data: vacc }, { data: exams }, { data: appts }] = await Promise.all([
    supabase.from("clients").select("id,name,phone").eq("id", p.client_id).single(),
    supabase.from("vaccinations").select("*").eq("pet_id", id).order("given_on", { ascending: false }),
    vet ? supabase.from("exam_notes").select("*").eq("pet_id", id).order("date", { ascending: false }).order("created_at", { ascending: false }) : empty,
    supabase.from("appointments").select("*").eq("pet_id", id).order("starts_at", { ascending: false }),
  ]);
  const here = `/app/hayvanlar/${id}`;
  const t = today();
  const ex = (exams ?? []) as Exam[];
  const lastWeight = ex.find((e) => e.weight != null)?.weight;
  // Her aşının son dozu
  const seen = new Set<string>();
  const nextDoses = (vacc ?? []).filter((v) => !seen.has(v.vaccine.toLowerCase()) && seen.add(v.vaccine.toLowerCase()) && v.next_due);
  const a = age(p.birth_date);
  return (
    <>
      <Flash m={msg} />
      <p><Link href={`/app/sahipler/${p.client_id}`}>← {owner?.name}</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>
          {SPECIES_ICON[p.species]} {p.name}
          <span className="muted" style={{ fontSize: 17 }}> · {SPECIES[p.species]}{p.breed ? `, ${p.breed}` : ""}{p.sex ? `, ${p.sex === "disi" ? "dişi" : "erkek"}` : ""}{p.neutered ? ", kısır" : ""}{a ? `, ${a}` : ""}</span>
          {p.deceased && <span className="tag r" style={{ marginLeft: 8 }}>öldü</span>}
        </h1>
        <div className="btns">
          {!p.deceased && <Link className="btn" href={`/app/takvim?p=${id}`}>+ Randevu ver</Link>}
          <WaButton phone={owner?.phone} text={`Merhaba ${(owner?.name ?? "").split(" ")[0]}, ${p.name} ile ilgili yazıyoruz: `} label="Sahibine yaz" />
        </div>
      </div>
      {p.note && <div className="note warn">⚠ {p.note}</div>}
      <div className="kpis">
        <div className="kpi"><span>Son kilo</span><b>{lastWeight != null ? `${Number(lastWeight).toLocaleString("tr-TR")} kg` : "–"}</b></div>
        <div className="kpi"><span>Mikroçip</span><b style={{ fontSize: 18 }}>{p.microchip ?? "–"}</b></div>
        <div className="kpi"><span>Ziyaret</span><b>{(appts ?? []).filter((x) => x.status === "geldi").length}</b></div>
        <div className="kpi"><span>Sıradaki aşı</span><b style={{ fontSize: 18 }}>{nextDoses.length ? fdate([...nextDoses].sort((x, y) => (x.next_due < y.next_due ? -1 : 1))[0].next_due) : "–"}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Aşı karnesi</h2>
          {nextDoses.length > 0 && (
            <ul className="list" style={{ marginBottom: 12 }}>
              {nextDoses.map((v) => (
                <li key={v.id}>
                  <span>{v.vaccine} · sonraki doz <span className={`tag ${v.next_due < t ? "r" : v.next_due <= addDays(t, 14) ? "w" : ""}`}>{fdate(v.next_due)}</span></span>
                  <WaButton phone={owner?.phone} text={vaccineText(clinic.name, owner?.name ?? "", p.name, v.vaccine, v.next_due)} label="Hatırlat" />
                </li>
              ))}
            </ul>
          )}
          <form action={addVaccination} className="grid">
            <input type="hidden" name="pet_id" value={id} />
            <input type="hidden" name="back" value={here} />
            <label>Aşı<input name="vaccine" required placeholder="Karma, kuduz, lösemi..." list="asilar" /></label>
            <datalist id="asilar">
              {["Karma aşı", "Kuduz aşısı", "Lösemi (FeLV)", "Bronşin (KC)", "Lyme", "İç-dış parazit uygulaması"].map((x) => <option key={x} value={x} />)}
            </datalist>
            <label>Uygulama<input type="date" name="given_on" defaultValue={t} /></label>
            <label>Sonraki doz<input type="date" name="next_due" defaultValue={addDays(t, 365)} /></label>
            <label>Lot / seri no<input name="lot" /></label>
            <button className="ghost">Aşıyı kaydet</button>
          </form>
          <div className="scroll">
            <table style={{ marginTop: 10 }}>
              <thead><tr><th>Tarih</th><th>Aşı</th><th>Sonraki</th><th>Lot</th><th></th></tr></thead>
              <tbody>
                {(vacc ?? []).map((v) => (
                  <tr key={v.id}>
                    <td>{fdate(v.given_on)}</td><td>{v.vaccine}</td><td>{v.next_due ? fdate(v.next_due) : "–"}</td><td>{v.lot ?? ""}</td>
                    <td><form action={deleteVaccination}><input type="hidden" name="id" value={v.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></td>
                  </tr>
                ))}
                {!vacc?.length && <tr><td colSpan={5} className="muted">Aşı kaydı yok.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        {vet && (
          <div className="box notes">
            <h2>Muayene notları <span className="lock">🔒 yalnızca hekim görür</span></h2>
            <WeightChart rows={ex} />
            <details className="add">
              <summary className="btn">+ Muayene notu</summary>
              <form action={addExam}>
                <input type="hidden" name="pet_id" value={id} />
                <input type="hidden" name="back" value={here} />
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 10 }}>
                  <label>Tarih<input type="date" name="date" defaultValue={t} /></label>
                  <label>Kilo (kg)<input name="weight" inputMode="decimal" placeholder="4,2" /></label>
                  <label>Ateş (°C)<input name="temperature" inputMode="decimal" placeholder="38,5" /></label>
                </div>
                <label>Şikâyet / anamnez<textarea name="complaint" /></label>
                <label>Bulgular<textarea name="findings" /></label>
                <label>Tanı<input name="diagnosis" /></label>
                <label>Tedavi / reçete<textarea name="treatment" /></label>
                <button>Notu kaydet</button>
              </form>
            </details>
            {ex.map((e) => (
              <article key={e.id}>
                <small>
                  {fdate(e.date)}{e.weight != null ? ` · ${Number(e.weight).toLocaleString("tr-TR")} kg` : ""}{e.temperature != null ? ` · ${Number(e.temperature).toLocaleString("tr-TR")} °C` : ""}
                  <form action={deleteExam} className="inline"><input type="hidden" name="id" value={e.id} /><input type="hidden" name="back" value={here} /><button className="danger" style={{ minHeight: 0, padding: "0 6px", fontSize: 12 }}>sil</button></form>
                </small>
                {e.complaint && <p><b>Şikâyet:</b> {e.complaint}</p>}
                {e.findings && <p><b>Bulgular:</b> {e.findings}</p>}
                {e.diagnosis && <p><b>Tanı:</b> {e.diagnosis}</p>}
                {e.treatment && <p><b>Tedavi:</b> {e.treatment}</p>}
              </article>
            ))}
            {!ex.length && <p className="muted">Henüz muayene notu yok.</p>}
          </div>
        )}
        <div className="box">
          <h2>Randevular</h2>
          <ul className="list">
            {(appts ?? []).map((x) => (
              <li key={x.id}>
                <Link href={`/app/randevu/${x.id}`}>{fdate(localDate(x.starts_at))} {localTime(x.starts_at)} · {x.title}</Link>
                <span>{tl(x.price)} <StatusTag status={x.status} /></span>
              </li>
            ))}
            {!appts?.length && <li className="muted">Henüz randevu yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Hayvan kartı</h2>
          <form action={updatePet}>
            <input type="hidden" name="id" value={id} />
            <PetFields p={p} />
            <label className="check"><input type="checkbox" name="deceased" defaultChecked={p.deceased} /><span>Hayvan öldü (hatırlatmalar durur, kayıtlar saklanır)</span></label>
            <button className="ghost">Kaydet</button>
          </form>
          <form action={deletePet} className="btns" style={{ alignItems: "end", marginTop: 14 }}>
            <input type="hidden" name="id" value={id} />
            <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
            <button className="danger">Hayvanı ve kayıtlarını sil</button>
          </form>
        </div>
      </div>
    </>
  );
}
