import Link from "next/link";
import { setStage, setStatus } from "./actions";
import type { Resource, Shoot } from "@/lib/studio";
import { STAGES, STATUS, daysLeft, fdate, hour, localDate, nextStage, span, stagesOf, stamp, tl, waLink, ydate } from "@/lib/util";

type Named = { customers: { name: string; partner?: string | null } | null };
export const customerName = (x: Named) => [x.customers?.name ?? "Müşteri", x.customers?.partner].filter(Boolean).join(" ve ");
export const day = (x: { starts_at: string }) => localDate(x.starts_at);

export function StatusTag({ x }: { x: Pick<Shoot, "status" | "stage"> }) {
  const [t, c] = x.status === "cekildi" ? [STAGES[x.stage].name, STAGES[x.stage].tag] : STATUS[x.status] ?? [x.status, ""];
  return <span className={`tag ${c}`}>{t}</span>;
}
export const DueTag = ({ x }: { x: Pick<Shoot, "due_on" | "stage"> }) => {
  if (!x.due_on || x.stage === "teslim") return null;
  const t = daysLeft(x.due_on);
  return <span className={`tag ${t.includes("geçti") ? "r" : t === "bugün" ? "w" : ""}`}>{t}</span>;
};
export const Stars = ({ n }: { n: number }) => <span aria-label={`5 üzerinden ${n}`} style={{ color: n <= 3 ? "var(--bad)" : "inherit", whiteSpace: "nowrap" }}>{"★".repeat(n)}{"☆".repeat(5 - n)}</span>;

/** Durum değiştirme düğmeleri: her durumda yalnızca mantıklı sonraki adımlar */
export function StatusButtons({ x, back }: { x: Pick<Shoot, "id" | "status" | "stage" | "starts_at">; back: string }) {
  const opts: [string, string][] =
    x.status === "talep" ? [["planli", "Kaporasız kesinleştir"], ["iptal", "Vazgeçildi"]]
    : x.status === "planli" ? (new Date(x.starts_at).getTime() < Date.now() ? [["cekildi", "Çekildi"], ["iptal", "İptal et"]] : [["iptal", "İptal et"]])
    : x.status === "cekildi" ? (x.stage === "yukleme" ? [["planli", "Çekilmedi, geri al"]] : [])
    : [["planli", "Geri al"]];
  return (
    <span className="btns">
      {opts.map(([st, label]) => (
        <form key={st} action={setStatus} className="inline">
          <input type="hidden" name="id" value={x.id} /><input type="hidden" name="status" value={st} /><input type="hidden" name="back" value={back} />
          <button className={st === "iptal" ? "danger" : st === "cekildi" ? "small" : "link"}>{label}</button>
        </form>
      ))}
    </span>
  );
}

/** Teslimi bir sonraki aşamaya taşır */
export function NextStage({ x, back }: { x: Shoot; back: string }) {
  const to = nextStage(x);
  if (x.status !== "cekildi" || !to) return null;
  if (to === "secim" && !x.gallery_url) return <Link className="btn small ghost" href={`/app/cekim/${x.id}#teslim`}>Galeri bağlantısı ekle</Link>;
  if (x.stage === "secim") return null; // sıradaki adım müşteride; elle ilerletme çekim sayfasında
  return (
    <form action={setStage} className="inline">
      <input type="hidden" name="id" value={x.id} /><input type="hidden" name="stage" value={to} /><input type="hidden" name="back" value={back} />
      <button className="small">{to === "secim" ? "Seçime aç" : to === "duzenleme" ? "Düzenlemeye al" : to === "baski" ? "Baskıya gönder" : to === "hazir" ? "Hazır" : "Teslim edildi"}</button>
    </form>
  );
}

/** Müşterinin de gördüğü aşama çizgisi */
export function Steps({ x }: { x: { stage: string; select_limit: number; has_print: boolean } }) {
  const list = stagesOf(x), i = list.indexOf(x.stage);
  return <ol className="steps">{list.map((k, n) => <li key={k} className={n < i || x.stage === "teslim" ? "ok" : n === i ? "now" : ""} aria-current={n === i ? "step" : undefined}>{k === "yukleme" ? "Ayıklama" : k === "secim" ? "Seçim" : k === "duzenleme" ? "Rötuş" : k === "baski" ? "Baskı" : k === "hazir" ? "Hazır" : "Teslim"}</li>)}</ol>;
}

/** Ekip ve salon seçimi: kutucuklar */
export function CrewPicker({ all, busy, chosen }: { all: Resource[]; busy?: Map<string, string>; chosen: string[] }) {
  const row = (kind: string, title: string) => {
    const l = all.filter((r) => r.kind === kind && (r.active || chosen.includes(r.id)));
    return l.length > 0 && (
      <fieldset className="pick"><legend>{title}</legend>
        {l.map((r) => { const b = busy?.get(r.id); return <label key={r.id} className={b && !chosen.includes(r.id) ? "busy" : ""}><input type="checkbox" name="crew" value={r.id} defaultChecked={chosen.includes(r.id)} disabled={!!b && !chosen.includes(r.id)} /><span>{r.name}{r.job && <small> {r.job}</small>}{b && <small> · {b}</small>}</span></label>; })}
      </fieldset>
    );
  };
  return <>{row("kisi", "Kim gidiyor")}{row("salon", "Salon")}</>;
}

const hi = (x: Named) => `Merhaba ${(x.customers?.name ?? "").split(" ")[0]}`;
const when = (x: Shoot) => `${fdate(day(x), true)} saat ${hour(x.starts_at)}`;
export const depositText = (studio: string, x: Shoot, site: string, note: string | null) => `${hi(x)}, ${when(x)} için "${x.title}" gününüzü ayırdık.${Number(x.deposit) > 0 ? ` Kesinleşmesi için ${tl(x.deposit)} kapora bekliyoruz${x.hold_until ? `, son zaman ${stamp(x.hold_until)}` : ""}.` : ""}${note ? ` ${note}` : ""} Ayrıntı ve sözleşme: ${site}/d/${x.token} ${studio}`;
export const confirmText = (studio: string, x: Shoot, site: string) => `${hi(x)}, çekiminiz kesinleşti: ${x.title}, ${when(x)}. Paketiniz, sözleşmeniz ve ödeme durumunuz: ${site}/d/${x.token} ${studio}`;
export const remindText = (studio: string, x: Shoot, site: string) => `${hi(x)}, ${when(x)} için "${x.title}" çekiminizi hatırlatırız.${x.place ? ` Yer: ${x.place}.` : ""} Ayrıntı: ${site}/d/${x.token} ${studio}`;
export const selectText = (studio: string, x: Shoot, site: string) => `${hi(x)}, "${x.title}" fotoğraflarınız seçiminize hazır. Beğendiğiniz ${x.select_limit} fotoğrafın numarasını bu sayfadan gönderin: ${site}/d/${x.token} ${studio}`;
export const readyText = (studio: string, x: Shoot, left: number, site: string) => `${hi(x)}, "${x.title}" ${x.has_print ? "fotoğraflarınız ve albümünüz" : "fotoğraflarınız"} hazır.${left > 0 ? ` Kalan tutar: ${tl(left)}.` : ""} ${site}/d/${x.token} ${studio}`;
export const crewText = (r: Resource, site: string) => `Merhaba ${r.name.split(" ")[0]}, çekimlerin, saatler ve yol tarifi: ${site}/e/${r.token}`;

/** Bu çekim için şu an en anlamlı WhatsApp mesajı */
export function NextMessage({ x, studio, site, left, note }: { x: Shoot; studio: string; site: string; left: number; note: string | null }) {
  const p = x.customers?.phone;
  if (x.status === "talep") return <WaButton phone={p} text={depositText(studio, x, site, note)} label="Kapora iste" />;
  if (x.status === "planli") return !x.agreed_at ? <WaButton phone={p} text={confirmText(studio, x, site)} label="Sözleşmeyi gönder" /> : <WaButton phone={p} text={remindText(studio, x, site)} label="Hatırlat" />;
  if (x.status === "cekildi" && x.stage === "secim") return <WaButton phone={p} text={selectText(studio, x, site)} label="Seçim iste" />;
  if (x.status === "cekildi" && ["hazir", "teslim"].includes(x.stage)) return <WaButton phone={p} text={readyText(studio, x, left, site)} label={x.stage === "teslim" && left > 0 ? "Ödeme iste" : "Hazır haberi ver"} />;
  return null;
}

export function WaButton({ phone, text, label = "WhatsApp" }: { phone?: string | null; text: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return <span className="muted">Telefon yok</span>;
  return <a className="btn wa small" href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}

export function ShootLine({ x, crew, children, date = true }: { x: Shoot; crew?: string; children?: React.ReactNode; date?: boolean }) {
  return (
    <li>
      <span>
        <Link href={`/app/cekim/${x.id}`}><b>{customerName(x)}</b></Link>{" "}
        <span className="muted">{date && `${ydate(day(x))}, `}{span(x.starts_at, x.minutes)} · {[x.title, x.place, crew].filter(Boolean).join(" · ")}</span>
      </span>
      {children && <span className="btns" style={{ alignItems: "center" }}>{children}</span>}
    </li>
  );
}
