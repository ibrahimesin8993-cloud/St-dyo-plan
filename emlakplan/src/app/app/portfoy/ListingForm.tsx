import type { Agent, Listing } from "@/lib/office";
import { KIND, ROOMS, TYPE } from "@/lib/util";
import { saveListing } from "../actions";
import { AgentSelect } from "../parts";

export default function ListingForm({ l, agents, admin, me, city, children }: { l?: Listing; agents: Agent[]; admin: boolean; me: string | null; city?: string; children?: React.ReactNode }) {
  const rooms = l?.rooms && !ROOMS.includes(l.rooms) ? [l.rooms, ...ROOMS] : ROOMS;
  return (
    <form action={saveListing}>
      {l && <input type="hidden" name="id" value={l.id} />}
      <div className="fields">
        <label>İlan türü<select name="kind" defaultValue={l?.kind}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Taşınmaz<select name="type" defaultValue={l?.type}>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Başlık<input name="title" required minLength={3} maxLength={120} defaultValue={l?.title} placeholder="Moda'da deniz manzaralı 2+1" /></label>
        <label>Fiyat ya da aylık kira (₺)<input name="price" type="number" min={1} step="0.01" required defaultValue={l ? Number(l.price) : undefined} /></label>
        <label>İl<input name="city" required minLength={2} maxLength={60} defaultValue={l?.city ?? city} /></label>
        <label>İlçe<input name="district" required minLength={2} maxLength={60} defaultValue={l?.district} /></label>
        <label>Mahalle<input name="neighborhood" maxLength={80} defaultValue={l?.neighborhood ?? ""} /></label>
        <label>Oda<select name="rooms" defaultValue={l?.rooms ?? ""}><option value="">Yok / belirtilmedi</option>{rooms.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label>Metrekare<input name="m2" type="number" min={1} defaultValue={l?.m2 ?? ""} /></label>
        <label>Kat<input name="floor" maxLength={20} defaultValue={l?.floor ?? ""} placeholder="3 / 5" /></label>
        <label>Bina yaşı<input name="building_age" type="number" min={0} max={300} defaultValue={l?.building_age ?? ""} /></label>
        <label>Aylık aidat (₺)<input name="dues" type="number" min={0} step="0.01" defaultValue={l?.dues ?? ""} /></label>
        <label>Ada<input name="block_no" maxLength={20} defaultValue={l?.block_no ?? ""} /></label>
        <label>Parsel<input name="parcel_no" maxLength={20} defaultValue={l?.parcel_no ?? ""} /></label>
        <label>Yetkinin bitiş tarihi<input name="auth_end" type="date" defaultValue={l?.auth_end ?? ""} /></label>
        {admin ? <label>Danışman<AgentSelect agents={agents} value={l ? l.agent_id : me} /></label> : null}
        <label>İlan / fotoğraf bağlantısı<input name="link" type="url" maxLength={500} defaultValue={l?.link ?? ""} placeholder="https://" /></label>
        {children}
      </div>
      <label>Açıklama (online sayfada görünür)<textarea name="description" maxLength={3000} defaultValue={l?.description ?? ""} style={{ marginTop: 4 }} /></label>
      <label className="check"><input type="checkbox" name="online" defaultChecked={l?.online ?? true} /><span>Online portföy sayfamda göster (yalnızca yetki süresi geçerliyken görünür)</span></label>
      <button className={l ? "ghost" : ""}>{l ? "Kaydet" : "Portföyü ekle"}</button>
    </form>
  );
}
