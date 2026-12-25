import Link from "next/link";
import { RES, requireRestaurant, type Reservation, type Stats } from "@/lib/rest";
import { DAYS, addDays, fdate, localTime, net, serviceToday, tl, weekday } from "@/lib/util";
import Flash from "../Flash";
import { guest } from "../parts";

export default async function Gelmeyenler({ searchParams }: { searchParams: Promise<{ m?: string; gun?: string }> }) {
  const sp = await searchParams;
  const { supabase, rest } = await requireRestaurant();
  const span = sp.gun === "30" ? 30 : sp.gun === "365" ? 365 : 90;
  const since = addDays(serviceToday(rest.open_to), -span);
  const [{ data: rs }, { data: st }, { data: cs }, { data: ks }] = await Promise.all([
    supabase.from("reservations").select(RES).in("status", ["oturdu", "tamam", "gelmedi"]).neq("source", "kapida").gte("day", since).order("starts_at", { ascending: false }),
    supabase.from("customer_stats").select("*").gt("noshows", 0).order("noshows_year", { ascending: false }).order("last_noshow", { ascending: false }),
    supabase.from("customers").select("id,name,phone"),
    supabase.from("payments").select("kind,amount,reservation_id,reservations!inner(status,day)").in("kind", ["kapora", "iade"]).eq("reservations.status", "gelmedi").gte("reservations.day", since),
  ]);
  const all = (rs ?? []) as Reservation[], missed = all.filter((r) => r.status === "gelmedi");
  const cl = new Map((cs ?? []).map((c) => [c.id, c])), list = (st ?? []) as Stats[];
  const rate = (xs: Reservation[]) => (xs.length ? Math.round((xs.filter((r) => r.status === "gelmedi").length / xs.length) * 100) : 0);
  const groups: [string, Reservation[]][] = [
    ["Teyit edenler", all.filter((r) => r.confirmed_at)], ["Teyit etmeyenler", all.filter((r) => !r.confirmed_at)],
    ["İnternetten", all.filter((r) => r.source === "online")], ["Telefonla", all.filter((r) => r.source === "telefon")],
  ];
  const days = DAYS.map((d, i) => [d, all.filter((r) => weekday(r.day) === i)] as const).filter(([, x]) => x.length);
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1 style={{ fontSize: 28 }}>Gelmeyenler</h1>
        <div className="chips" style={{ margin: 0 }}>{[[30, "30 gün"], [90, "90 gün"], [365, "1 yıl"]].map(([g, l]) => <Link key={g} className={g === span ? "on" : ""} href={`/app/gelmeyenler?gun=${g}`}>{l}</Link>)}</div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Gelmeyen rezervasyon</span><b>{missed.length}</b><span>{all.length} rezervasyon içinde</span></div>
        <div className="kpi"><span>Gelmeme oranı</span><b>%{rate(all)}</b></div>
        <div className="kpi"><span>Boş kalan sandalye</span><b>{missed.reduce((a, r) => a + r.party, 0)}</b></div>
        <div className="kpi"><span>Yanan kapora</span><b>{tl(net(ks ?? []))}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Gelmeyen misafirler</h2>
          <p className="muted" style={{ marginTop: -4 }}>Son bir yılda {rest.noshow_limit} kez gelmeyenin internetten yaptığı rezervasyon kendiliğinden onaylanmaz, sana sorulur. Sınırı <Link href="/app/ayarlar">Ayarlar</Link>&apos;dan değiştir.</p>
          <ul className="list">
            {list.map((x) => (
              <li key={x.customer_id}>
                <span><Link href={`/app/misafirler/${x.customer_id}`}>{cl.get(x.customer_id)?.name}</Link> <span className="muted">· {x.visits} kez geldi · en son {fdate(x.last_noshow)} gelmedi</span></span>
                <span className={`tag ${x.noshows_year >= rest.noshow_limit ? "r" : ""}`}>{x.noshows} kez{x.noshows_year >= rest.noshow_limit && ", onaya düşer"}</span>
              </li>
            ))}
            {!list.length && <li className="muted">Şimdiye kadar gelmeyen misafir yok.</li>}
          </ul>
        </div>
        <div>
          <div className="box">
            <h2>Kim daha çok gelmiyor?</h2>
            <table><thead><tr><th></th><th>Rezervasyon</th><th>Gelmeyen</th><th>Oran</th></tr></thead><tbody>
              {[...groups, ...days].map(([l, x]) => <tr key={l}><td>{l}</td><td>{x.length}</td><td>{x.filter((r) => r.status === "gelmedi").length}</td><td><b>{x.length ? `%${rate([...x])}` : "–"}</b></td></tr>)}
            </tbody></table>
          </div>
          <div className="box">
            <h2>Son gelmeyen rezervasyonlar</h2>
            <ul className="list">
              {missed.slice(0, 15).map((r) => <li key={r.id}><Link href={`/app/rezervasyon/${r.id}`}>{fdate(r.day)} {localTime(r.starts_at)} · {guest(r)}</Link><span className="muted">{r.party} kişi</span></li>)}
              {!missed.length && <li className="muted">Bu dönemde yok.</li>}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
