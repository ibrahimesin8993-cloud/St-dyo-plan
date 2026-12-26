import Link from "next/link";
import { requireInn, type Guest, type Room } from "@/lib/inn";
import { DOC, addDays, fdate, stamp, today } from "@/lib/util";
import { markKbs } from "../actions";
import Flash from "../Flash";
import CopyText from "./CopyText";

type Row = Guest & { reservations: { id: string; status: string; check_in: string; check_out: string; adults: number; children: number; customers: { name: string } | null } };

/** KBS takip listesi: kim bildirildi, kim bekliyor. Bildirim KBS'nin kendi ekranından yapılır. */
export default async function Kbs({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, inn } = await requireInn();
  const [{ data: gs }, { data: inside }, { data: rms }] = await Promise.all([
    supabase.from("guests").select("*, reservations!inner(id,status,check_in,check_out,adults,children,customers(name))").in("reservations.status", ["iceride", "cikti"]).gte("reservations.check_out", addDays(today(), -30)).order("created_at"),
    supabase.from("reservations").select("id,adults,children,customers(name),guests(id)").eq("status", "iceride").order("check_in"),
    supabase.from("rooms").select("id,name"),
  ]);
  const list = (gs ?? []) as unknown as Row[], room = new Map(((rms ?? []) as Room[]).map((x) => [x.id, x.name]));
  const toIn = list.filter((g) => !g.kbs_in_at), toOut = list.filter((g) => g.kbs_in_at && !g.kbs_out_at && g.reservations.status === "cikti"), done = list.filter((g) => !toIn.includes(g) && !toOut.includes(g));
  const missing = ((inside ?? []) as unknown as { id: string; adults: number; children: number; customers: { name: string } | null; guests: { id: string }[] }[]).map((r) => ({ ...r, n: r.adults + r.children - r.guests.length })).filter((r) => r.n > 0);
  const Item = ({ g, which }: { g: Row; which?: "in" | "out" }) => (
    <li>
      <span>
        <b>{g.name}</b> <span className="muted">{room.get(g.room_id ?? "") ?? "oda seçilmedi"} · {g.nationality}{g.birth_date && ` · d. ${g.birth_date.split("-").reverse().join(".")}`}</span><br />
        <span className="doc">{DOC[g.doc_kind]}: {g.doc_no ? <CopyText text={g.doc_no} /> : <Link href={`/app/rezervasyon/${g.reservation_id}`}>eksik, tamamla</Link>}</span>{!g.seen && which === "in" && <span className="tag w">kimliği görülmedi</span>}
      </span>
      <span className="btns" style={{ alignItems: "center" }}>
        {which ? <form action={markKbs}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="which" value={which} /><button className="small">{which === "in" ? "Girişi bildirdim" : "Çıkışı bildirdim"}</button></form>
          : <><span className="muted">{stamp(g.kbs_in_at!)}{g.kbs_out_at && ` – ${stamp(g.kbs_out_at)}`}</span><form action={markKbs}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="which" value={g.kbs_out_at ? "out" : "in"} /><input type="hidden" name="undo" value="1" /><button className="link">Geri al</button></form></>}
      </span>
    </li>
  );
  const All = ({ rows, which, label }: { rows: Row[]; which: "in" | "out"; label: string }) => rows.length > 1 && <form action={markKbs}><input type="hidden" name="which" value={which} />{rows.map((g) => <input key={g.id} type="hidden" name="id" value={g.id} />)}<button className="ghost">{label}</button></form>;
  const ready = toIn.filter((g) => g.doc_no);
  return (
    <>
      <Flash m={m} />
      <h1 style={{ marginBottom: 8 }}>KBS listesi</h1>
      <p className="note">Bu liste takip içindir, <b>KBS&apos;ye kendiliğinden bildirim göndermez</b>. Kişiyi Emniyet ya da Jandarma KBS ekranına gir, sonra burada &quot;bildirdim&quot; de. 1774 sayılı Kimlik Bildirme Kanunu girişlerin anlık bildirilmesini ister; bildirilmeyen kayıt için idari para cezası uygulanır.</p>
      {missing.length > 0 && <div className="box alert"><h2>İçeride, kimlik bilgisi eksik</h2><ul className="list">{missing.map((r) => <li key={r.id}><span><b>{r.customers?.name}</b> <span className="muted">{r.n} kişi eksik</span></span><Link className="btn small" href={`/app/rezervasyon/${r.id}`}>Tamamla</Link></li>)}</ul></div>}
      <div className="grid2">
        <div className="box">
          <div className="row"><h2 style={{ margin: 0 }}>Girişi bildirilecek <span className="muted">{toIn.length}</span></h2><All rows={ready} which="in" label="Hepsini bildirdim" /></div>
          {toIn.length ? <ul className="list">{toIn.map((g) => <Item key={g.id} g={g} which="in" />)}</ul> : <p className="muted">Bekleyen giriş yok.</p>}
        </div>
        <div className="box">
          <div className="row"><h2 style={{ margin: 0 }}>Çıkışı bildirilecek <span className="muted">{toOut.length}</span></h2><All rows={toOut} which="out" label="Hepsini bildirdim" /></div>
          {toOut.length ? <ul className="list">{toOut.map((g) => <Item key={g.id} g={g} which="out" />)}</ul> : <p className="muted">Bekleyen çıkış yok.</p>}
        </div>
      </div>
      <div className="box"><h2>Bildirilenler <span className="muted">son 30 gün, {done.length} kişi</span></h2>{done.length ? <ul className="list">{done.map((g) => <Item key={g.id} g={g} />)}</ul> : <p className="muted">Henüz yok.</p>}</div>
      <p className="muted">Kimlik ve pasaport numaraları çıkıştan {inn.id_keep_days} gün sonra bu uygulamadan silinir (Ayarlar&apos;dan değiştirebilirsin). Belge fotokopisi ya da fotoğrafı alma. Bugün {fdate(today())}.</p>
    </>
  );
}
