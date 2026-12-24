import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type PubListing = {
  no: number; kind: string; type: string; title: string; city: string; district: string; neighborhood: string | null; block_no: string | null; parcel_no: string | null;
  rooms: string | null; m2: number | null; floor: string | null; building_age: number | null; dues: number | null; price: number; old_price: number | null;
  description: string | null; link: string | null; agent: string | null;
};
export type Pub = { name: string; phone: string | null; city: string | null; license_no: string | null; active: boolean; listings: PubListing[] };

export const getOffice = cache(async (slug: string): Promise<Pub | null> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_office", { p_slug: slug });
  return data as Pub | null;
});
export async function officeOr404(slug: string): Promise<Pub> {
  const o = await getOffice(slug);
  if (!o) notFound();
  return o;
}

export const MSG: Record<string, string> = {
  riza_yok: "Devam etmek için aydınlatma metni kutusunu işaretlemelisin.",
  eksik: "Adını, geçerli bir telefon numarasını ve istenen bilgileri doldur.",
  kapali: "Bu ofis şu an online istek almıyor.",
  yok: "Bu ilan artık yayında değil.",
  zaman: "En erken 1 saat sonrası, en geç 30 gün içi ve 08:00 ile 21:00 arası bir saat seç.",
  zaten: "Bu isteği zaten aldık. Ofis seni arayacak.",
  limit: "Bugün çok fazla istek gönderildi. Lütfen ofisi telefonla ara.",
};

export function Shell({ o, slug, children }: { o: Pub; slug: string; children: React.ReactNode }) {
  return (
    <div className="pub">
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div>
          <h1><Link href={`/p/${slug}`} style={{ color: "inherit", textDecoration: "none" }}>{o.name}</Link></h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>{[o.city, o.license_no && `Yetki belgesi no: ${o.license_no}`].filter(Boolean).join(" · ")}</p>
        </div>
        {o.phone && <a className="btn ghost" href={`tel:${o.phone.replace(/[^0-9+]/g, "")}`}>{o.phone}</a>}
      </div>
      {children}
      <p className="muted" style={{ fontSize: 12, marginTop: 28 }}>EmlakPlan ile hazırlandı · <Link href="/yasal/musteri">Aydınlatma metni</Link></p>
    </div>
  );
}
export function Contact({ extra }: { extra: string }) {
  return (
    <>
      <div className="fields">
        <label>Adın soyadın<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
        <label>Telefon<input name="phone" type="tel" required maxLength={30} placeholder="05xx xxx xx xx" autoComplete="tel" /></label>
      </div>
      <label className="check"><input type="checkbox" name="consent" required /><span><Link href="/yasal/musteri" target="_blank">Aydınlatma metnini</Link> okudum. {extra}</span></label>
    </>
  );
}
