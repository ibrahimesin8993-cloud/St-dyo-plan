import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOffice, type Listing } from "@/lib/office";
import { KIND, TYPE, localDate, localTime, tl } from "@/lib/util";
import PrintButton from "./PrintButton";

// ŞABLON: Taşınmaz Ticareti Hakkında Yönetmelik m.19'daki bilgiler esas alındı. Kullanmadan önce bir hukukçuya kontrol ettirin.
export default async function Belge({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, office } = await requireOffice();
  const { data } = await supabase.from("viewings").select("starts_at, listings(*), customers(name,phone), agents(name)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const v = data as unknown as { starts_at: string; listings: Listing; customers: { name: string; phone: string | null } | null; agents: { name: string } | null };
  const l = v.listings, d = localDate(v.starts_at).split("-").reverse().join("."), blank = "................................";
  const sale = l.kind === "satilik", pct = Number(office.sale_fee_pct).toLocaleString("tr-TR"), months = Number(office.rent_fee_months).toLocaleString("tr-TR");
  return (
    <>
      <div className="row noprint">
        <Link href={`/app/gosterimler/${id}`}>← Gösterim</Link>
        <PrintButton />
      </div>
      {!office.license_no && <div className="note warn noprint">Yetki belgesi numaran boş. Ayarlar&apos;dan ekle, belgeye yazılsın.</div>}
      <article className="doc">
        <h1>Taşınmaz Gösterme Belgesi</h1>
        <h2>İşletme</h2>
        <table><tbody>
          <tr><td>İşletme adı / unvanı</td><td>{office.name}</td></tr>
          <tr><td>Yetki belgesi no</td><td>{office.license_no ?? blank}</td></tr>
          <tr><td>Telefon</td><td>{office.phone ?? blank}</td></tr>
          <tr><td>Gösteren danışman</td><td>{v.agents?.name ?? blank}</td></tr>
        </tbody></table>
        <h2>Taşınmaz gösterilen kişi</h2>
        <table><tbody>
          <tr><td>Adı soyadı</td><td>{v.customers?.name ?? blank}</td></tr>
          <tr><td>T.C. kimlik no (elle doldurulur)</td><td>{blank}</td></tr>
          <tr><td>Telefon</td><td>{v.customers?.phone ?? blank}</td></tr>
        </tbody></table>
        <h2>Taşınmaz</h2>
        <table><tbody>
          <tr><td>İl / ilçe / mahalle</td><td>{[l.city, l.district, l.neighborhood].filter(Boolean).join(" / ")}</td></tr>
          <tr><td>Ada / parsel</td><td>{l.block_no ?? "........"} / {l.parcel_no ?? "........"}</td></tr>
          <tr><td>Bağımsız bölüm no</td><td>{blank}</td></tr>
          <tr><td>Niteliği</td><td>{TYPE[l.type]}{l.rooms ? `, ${l.rooms}` : ""}{l.m2 ? `, ${l.m2} m²` : ""} (portföy no {l.no})</td></tr>
          <tr><td>{sale ? "Satış bedeli" : "Aylık kira bedeli"}</td><td>{tl(l.price)}</td></tr>
        </tbody></table>
        <h2>Gösterme</h2>
        <table><tbody>
          <tr><td>Amacı</td><td>{KIND[l.kind]} taşınmazın {sale ? "satın alınması" : "kiralanması"} için gösterilmesi</td></tr>
          <tr><td>Tarih ve saat</td><td>{d} {localTime(v.starts_at)}</td></tr>
          <tr><td>Hizmet bedeli</td><td>Toplam {sale ? `satış bedelinin %${pct}'i oranında` : `${months} aylık kira bedeli tutarında`} (KDV hariç). Aksi kararlaştırılmadıkça taraflarca eşit ödenir.</td></tr>
        </tbody></table>
        <p style={{ fontSize: 14 }}>Yukarıda bilgileri yazılı taşınmaz, belirtilen tarihte tarafıma gösterilmiştir. Yalnızca taşınmazın gösterilmesi için ayrıca bir bedel alınmaz; hizmet bedeli, alım satım veya kiralama işleminin gerçekleşmesi hâlinde doğar. Bu belge iki nüsha düzenlenmiş, bir nüshası tarafıma verilmiştir.</p>
        <div className="sign"><div>İşletme yetkilisi / danışman<br />İmza</div><div>Taşınmaz gösterilen kişi<br />İmza</div></div>
      </article>
      <p className="muted noprint" style={{ maxWidth: 800, margin: "0 auto" }}>Bu metin şablondur; kullanmadan önce bir hukukçuya kontrol ettir. Kimlik numarasını elle yaz, uygulamaya kaydedilmez. Her müşteri için ayrı, en az iki nüsha düzenle ve kendi nüshanı en az 5 yıl sakla.</p>
    </>
  );
}
