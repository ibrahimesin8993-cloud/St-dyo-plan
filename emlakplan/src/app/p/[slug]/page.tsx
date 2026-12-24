import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KIND, ROOMS, TYPE, place, priceOf, specs, tl } from "@/lib/util";
import { Contact, MSG, Shell, getOffice, officeOr404 } from "./shared";

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const base = `/p/${encodeURIComponent(g("slug"))}`;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_demand", {
    p_slug: g("slug"), p_name: g("name"), p_phone: g("phone"), p_kind: g("kind"), p_type: g("type") || null, p_areas: g("areas").split(","),
    p_rooms: f.getAll("rooms").map(String).filter((r) => ROOMS.includes(r)), p_max: Number(g("max")) || null, p_note: g("note"), p_consent: f.get("consent") === "on",
  });
  if (error) redirect(base + "?hata=" + encodeURIComponent("Bir sorun oluştu, tekrar dene.") + "#talep");
  if (data !== "ok") redirect(base + "?hata=" + encodeURIComponent(MSG[String(data)] ?? "Talep gönderilemedi.") + "#talep");
  redirect(base + "?tamam=1#talep");
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const o = await getOffice((await params).slug);
  return { title: o ? `${o.name} · Satılık ve kiralık portföy` : "Portföy" };
}

export default async function OnlinePortfoy({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const o = await officeOr404(slug);
  if (!o.active) return <Shell o={o} slug={slug}><p className="note">Online sayfa şu an kapalı. Lütfen ofisi telefonla ara.</p></Shell>;
  const tur = sp.tur && Object.hasOwn(KIND, sp.tur) ? sp.tur : "";
  const areas = [...new Set(o.listings.map((l) => l.district))].sort((a, b) => a.localeCompare(b, "tr"));
  const ilce = areas.includes(sp.ilce ?? "") ? sp.ilce! : "";
  const list = o.listings.filter((l) => (!tur || l.kind === tur) && (!ilce || l.district === ilce));
  const url = (x: Record<string, string>) => { const q = new URLSearchParams(Object.entries({ tur, ilce, ...x }).filter(([, v]) => v)).toString(); return `/p/${slug}${q ? `?${q}` : ""}`; };
  return (
    <Shell o={o} slug={slug}>
      {o.listings.length > 0 && <div className="chips" style={{ marginTop: 14 }}>
        {[["", "Tümü"], ...Object.entries(KIND)].map(([k, v]) => <Link key={k} href={url({ tur: k })} className={k === tur ? "on" : ""}>{v}</Link>)}
        {areas.length > 1 && areas.map((a) => <Link key={a} href={url({ ilce: a === ilce ? "" : a })} className={a === ilce ? "on" : ""}>{a}</Link>)}
      </div>}
      <div className="cards">
        {list.map((l) => (
          <Link key={l.no} href={`/p/${slug}/${l.no}`} className="prop">
            <span className="muted">{KIND[l.kind]} · {l.no}</span>
            <span className="t">{l.title}</span>
            <span className="muted">{place(l)}, {l.city}</span>
            <span className="muted">{specs(l)}</span>
            <span className="pr">{priceOf(l)} {l.old_price && <s>{tl(l.old_price)}</s>}</span>
          </Link>
        ))}
      </div>
      {!list.length && <p className="note">Şu an bu seçime uyan ilan yok. Aşağıdan ne aradığını yaz, uygun yer gelince ofis seni arasın.</p>}
      <div className="box" id="talep" style={{ maxWidth: 680 }}>
        <h2>Aradığını bulamadın mı?</h2>
        {sp.tamam ? <div className="note" role="status" style={{ margin: 0 }}><b>Talebini aldık.</b> Uygun bir yer çıkınca {o.name} seni arayacak.</div> : <>
          <p className="muted">Ne aradığını yaz, uygun yer gelince ofis sana haber versin.</p>
          {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
          <form action={request}>
            <input type="hidden" name="slug" value={slug} />
            <div className="fields">
              <label>Satın almak mı, kiralamak mı?<select name="kind"><option value="satilik">Satın almak</option><option value="kiralik">Kiralamak</option></select></label>
              <label>Taşınmaz<select name="type" defaultValue="daire"><option value="">Fark etmez</option>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Bütçen, en çok (₺)<input name="max" type="number" min={1} required /></label>
              <label>Bölgeler<input name="areas" maxLength={300} placeholder="İlçe ya da mahalle, virgülle" /></label>
            </div>
            <fieldset className="opts"><legend>Oda sayısı (isteğe bağlı)</legend><div>{ROOMS.slice(0, 6).map((r) => <label key={r} className="check"><input type="checkbox" name="rooms" value={r} /><span>{r}</span></label>)}</div></fieldset>
            <label>Eklemek istediğin<input name="note" maxLength={500} placeholder="Ör. asansörlü, okula yakın" /></label>
            <Contact extra="Talebimle ilgili benimle telefon ve WhatsApp üzerinden iletişime geçilmesini kabul ediyorum." />
            <button>Talebi gönder</button>
          </form>
        </>}
      </div>
    </Shell>
  );
}
