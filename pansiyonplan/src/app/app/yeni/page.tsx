import Link from "next/link";
import { requireInn, type Quote, type Room } from "@/lib/inn";
import { SOURCE, addDays, isDate, nights, stay, today } from "@/lib/util";
import { addReservation, blockRoom } from "../actions";
import Flash from "../Flash";
import GuestInput from "./GuestInput";
import RoomPicker from "../RoomPicker";

const int = (v: string | undefined, d: number, min: number) => (/^\d{1,2}$/.test(v ?? "") ? Math.max(min, Number(v)) : d);

/** Yeni rezervasyon: önce tarih ve kişi, sonra boş odalar ve fiyat, sonra misafir */
export default async function Yeni({ searchParams }: { searchParams: Promise<{ m?: string; in?: string; out?: string; y?: string; k?: string; c?: string; oda?: string }> }) {
  const sp = await searchParams;
  const { supabase, inn } = await requireInn();
  const t = today(), a = isDate(sp.in) ? sp.in : t, b = isDate(sp.out) && sp.out > a && nights(a, sp.out) <= 365 ? sp.out : addDays(a, inn.min_nights);
  const adults = int(sp.y, 2, 1), children = int(sp.k, 0, 0), n = nights(a, b);
  const [{ data: rs }, { data: qs }, { data: need }, { data: cs }] = await Promise.all([
    supabase.from("rooms").select("*").eq("active", true).order("sort").order("name"),
    supabase.rpc("room_quotes", { p_inn: inn.id, p_in: a, p_out: b }),
    supabase.rpc("need_nights", { p_inn: inn.id, p_in: a, p_out: b }),
    supabase.from("customers").select("id,name,phone").order("name"),
  ]);
  const quote = new Map(((qs ?? []) as Quote[]).map((q) => [q.room_id, q]));
  const rooms = ((rs ?? []) as Room[]).map((r) => ({ id: r.id, name: r.name, kind: r.kind, capacity: r.capacity, clean: r.clean, price: Number(quote.get(r.id)?.price ?? 0), free: quote.get(r.id)?.free ?? false }));
  const free = rooms.filter((r) => r.free).length;
  return (
    <>
      <Flash m={sp.m} />
      <h1 style={{ marginBottom: 12 }}>Yeni rezervasyon</h1>
      {!rooms.length && <div className="note">Önce <Link href="/app/odalar">odalarını ekle</Link>.</div>}
      <div className="box">
        <form className="grid" key={`${a}${b}${adults}${children}`}>
          <label>Giriş<input type="date" name="in" defaultValue={a} required /></label>
          <label>Çıkış<input type="date" name="out" defaultValue={b} required /></label>
          <label>Yetişkin<input type="number" name="y" min={1} max={99} defaultValue={adults} required /></label>
          <label>Çocuk<input type="number" name="k" min={0} max={99} defaultValue={children} /></label>
          {sp.c && <input type="hidden" name="c" value={sp.c} />}
          <button className="ghost">Boş odaları göster</button>
        </form>
      </div>
      {rooms.length > 0 && (
        <div className="box" key={`${a}${b}${adults}${children}${sp.oda}${sp.m}`}>
          <h2>{stay(a, b)} · {free} boş oda</h2>
          {(need ?? 1) > n && <p className="note warn">Bu tarihlerde en az {need} gece kuralın var. Elle eklerken yine de kaydedebilirsin.</p>}
          {a < t && <p className="note warn">Giriş tarihi geçmişte.</p>}
          <form action={addReservation}>
            <input type="hidden" name="in" value={a} /><input type="hidden" name="out" value={b} /><input type="hidden" name="adults" value={adults} /><input type="hidden" name="children" value={children} />
            <RoomPicker rooms={rooms} people={adults + children} nights={n} depositPct={inn.deposit_pct} picked={sp.oda && rooms.some((r) => r.id === sp.oda && r.free) ? [sp.oda] : undefined} soon={a <= addDays(t, 1)} />
            <GuestInput guests={(cs ?? []).map((c) => ({ id: c.id, label: c.phone ? `${c.name} · ${c.phone}` : c.name }))} initial={sp.c}>
              <label>Nereden geldi<select name="source">{Object.entries(SOURCE).filter(([k]) => k !== "online").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Tahmini varış<input name="arrival" maxLength={60} placeholder="Ör. 18:00" /></label>
              <label>Not<input name="note" maxLength={300} placeholder="Ör. bebek yatağı, giriş katı" /></label>
            </GuestInput>
            <div className="btns" style={{ alignItems: "center", margin: "4px 0 8px" }}>
              <label className="check" style={{ margin: 0 }}><input type="checkbox" name="deposit_paid" /><span>Kapora şimdi alındı</span></label>
              <label style={{ margin: 0 }}><select name="method" aria-label="Kapora yöntemi" defaultValue="Havale"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
            </div>
            <label className="check"><input type="checkbox" name="hold" defaultChecked={inn.deposit_pct > 0} /><span>Kapora gelene kadar odayı {inn.hold_hours} saat tut; gelmezse oda kendiliğinden yeniden satışa açılsın</span></label>
            <button>Rezervasyonu kaydet</button>
          </form>
        </div>
      )}
      {rooms.length > 0 && (
        <details className="add">
          <summary className="btn ghost">Odayı satışa kapat (boya, arıza, kendi kullanımın)</summary>
          <div className="box">
            <form action={blockRoom} className="grid">
              <label>Oda<select name="room" defaultValue={sp.oda}>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
              <label>İlk gece<input type="date" name="in" defaultValue={a} required /></label>
              <label>Yeniden açılacağı gün<input type="date" name="out" defaultValue={b} required /></label>
              <label>Neden<input name="note" maxLength={300} placeholder="Ör. boya" /></label>
              <button className="ghost">Odayı kapat</button>
            </form>
          </div>
        </details>
      )}
    </>
  );
}
