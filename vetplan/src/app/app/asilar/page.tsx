import Link from "next/link";
import { requireClinic, SPECIES_ICON } from "@/lib/clinic";
import { addDays, daysBetween, fdate, today } from "@/lib/util";
import { markReminded } from "../actions";
import Flash from "../Flash";
import { WaButton, vaccineText } from "../parts";

const RANGES: [string, string, number][] = [["14", "14 gün", 14], ["30", "30 gün", 30], ["60", "60 gün", 60]];

export default async function Asilar({ searchParams }: { searchParams: Promise<{ m?: string; g?: string }> }) {
  const sp = await searchParams;
  const range = RANGES.find((r) => r[0] === sp.g) ?? RANGES[1];
  const { supabase, clinic } = await requireClinic();
  const t = today();
  const [{ data: due }, { data: pets }, { data: clients }] = await Promise.all([
    supabase.from("vaccine_due").select("*").not("next_due", "is", null).lte("next_due", addDays(t, range[2])).order("next_due"),
    supabase.from("pets").select("id,name,species,client_id"),
    supabase.from("clients").select("id,name,phone"),
  ]);
  const pm = new Map((pets ?? []).map((p) => [p.id, p]));
  const cm = new Map((clients ?? []).map((c) => [c.id, c]));
  const list = due ?? [];
  const open = list.filter((v) => !v.reminded_at);
  const done = list.filter((v) => v.reminded_at);
  const here = `/app/asilar?g=${range[0]}`;
  const Row = ({ v }: { v: (typeof list)[number] }) => {
    const p = pm.get(v.pet_id), c = cm.get(v.client_id);
    const diff = daysBetween(t, v.next_due);
    return (
      <tr>
        <td><span className={`tag ${diff < 0 ? "r" : diff <= 7 ? "w" : ""}`}>{fdate(v.next_due)}</span> <span className="muted">{diff < 0 ? `${-diff} gün gecikti` : diff === 0 ? "bugün" : `${diff} gün sonra`}</span></td>
        <td><Link href={`/app/hayvanlar/${v.pet_id}`}>{SPECIES_ICON[p?.species ?? "diger"]} {p?.name}</Link></td>
        <td>{v.vaccine}</td>
        <td><Link href={`/app/sahipler/${v.client_id}`}>{c?.name}</Link></td>
        <td>
          <span className="btns" style={{ alignItems: "center" }}>
            <WaButton phone={c?.phone} text={vaccineText(clinic.name, c?.name ?? "", p?.name ?? "", v.vaccine, v.next_due)} label="WhatsApp" />
            <Link className="btn ghost" style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }} href={`/app/takvim?p=${v.pet_id}`}>Randevu</Link>
            <form action={markReminded} className="inline">
              <input type="hidden" name="id" value={v.id} />
              <input type="hidden" name="back" value={here} />
              {v.reminded_at && <input type="hidden" name="undo" value="1" />}
              <button className="link">{v.reminded_at ? "geri al" : "hatırlatıldı"}</button>
            </form>
          </span>
        </td>
      </tr>
    );
  };
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 26 }}>Aşı takvimi</h1>
        <div className="chips" style={{ margin: 0 }}>
          {RANGES.map(([k, l]) => <Link key={k} className={k === range[0] ? "on" : ""} href={`/app/asilar?g=${k}`}>{l} içinde</Link>)}
        </div>
      </div>
      <p className="muted">Her hayvanın her aşısının son dozuna göre sonraki doz tarihi. Geciken aşılar da listede. WhatsApp ile hatırlattıktan sonra &quot;hatırlatıldı&quot; işaretle; aşı yapılınca kendiliğinden listeden düşer.</p>
      <div className="box scroll">
        <h2>Hatırlatılacak ({open.length})</h2>
        <table>
          <thead><tr><th>Tarih</th><th>Hayvan</th><th>Aşı</th><th>Sahibi</th><th></th></tr></thead>
          <tbody>
            {open.map((v) => <Row key={v.id} v={v} />)}
            {!open.length && <tr><td colSpan={5} className="muted">Bu aralıkta hatırlatılacak aşı yok.</td></tr>}
          </tbody>
        </table>
      </div>
      {done.length > 0 && (
        <div className="box scroll">
          <h2>Hatırlatıldı, aşı bekleniyor ({done.length})</h2>
          <table><tbody>{done.map((v) => <Row key={v.id} v={v} />)}</tbody></table>
        </div>
      )}
    </>
  );
}
