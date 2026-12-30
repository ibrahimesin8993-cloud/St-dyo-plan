import Link from "next/link";
import { login, signup } from "./actions";
import { UUID } from "@/lib/util";
import Logo from "../Logo";

export default async function Giris({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const kayit = sp.mod === "kayit", davet = sp.davet && UUID.test(sp.davet) ? sp.davet : "", q = davet ? `davet=${davet}` : "";
  return (
    <div className="auth">
      <Logo dark />
      <h1 style={{ marginTop: 16 }}>{kayit ? (davet ? "Büroya katıl" : "14 gün ücretsiz dene") : "Giriş yap"}</h1>
      <p className="muted">{kayit ? (davet ? "Kendi e-postan ve şifrenle hesap aç." : "Hesabını oluştur, büronu 2 dakikada kur.") : "Hesabına giriş yap."}</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      {sp.bilgi && <p className="note">{sp.bilgi}</p>}
      <form action={kayit ? signup : login}>
        {davet && <input type="hidden" name="davet" value={davet} />}
        <label>E-posta<input name="email" type="email" required autoComplete="email" /></label>
        <label>Şifre<input name="password" type="password" required minLength={kayit ? 8 : undefined} autoComplete={kayit ? "new-password" : "current-password"} /></label>
        {kayit && (
          <label className="check">
            <input type="checkbox" required />
            <span><Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link>&apos;ni okudum, <Link href="/yasal/sozlesme">Kullanım Sözleşmesi</Link>&apos;ni ve <Link href="/yasal/isleyen">Veri İşleme Sözleşmesi</Link>&apos;ni kabul ediyorum.</span>
          </label>
        )}
        <button style={{ width: "100%" }}>{kayit ? "Hesap oluştur" : "Giriş yap"}</button>
      </form>
      <p className="muted" style={{ marginTop: 16 }}>
        {kayit ? <>Hesabın var mı? <Link href={`/giris?${q}`}>Giriş yap</Link></> : <>Hesabın yok mu? <Link href={`/giris?mod=kayit&${q}`}>{davet ? "Hesap aç" : "Ücretsiz dene"}</Link></>}
      </p>
    </div>
  );
}
