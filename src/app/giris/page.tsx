import Link from "next/link";
import { login, signup } from "./actions";

export default async function Giris({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const kayit = sp.mod === "kayit";
  return (
    <div className="auth">
      <Link href="/" className="logo" style={{ color: "var(--plum)" }}>Stüdyo<b>Plan</b></Link>
      <h1 style={{ marginTop: 16 }}>{kayit ? "14 gün ücretsiz dene" : "Giriş yap"}</h1>
      <p className="muted">{kayit ? "Hesabını oluştur, stüdyonu 2 dakikada kur." : "Stüdyo hesabına giriş yap."}</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      {sp.bilgi && <p className="note">{sp.bilgi}</p>}
      <form action={kayit ? signup : login}>
        <label>E-posta<input name="email" type="email" required autoComplete="email" /></label>
        <label>Şifre<input name="password" type="password" required minLength={kayit ? 8 : undefined} autoComplete={kayit ? "new-password" : "current-password"} /></label>
        {kayit && (
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <input type="checkbox" required style={{ width: 20, minHeight: 20, marginTop: 2 }} />
            <span><Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link>&apos;ni okudum, <Link href="/yasal/sozlesme">Kullanım Sözleşmesi</Link>&apos;ni kabul ediyorum.</span>
          </label>
        )}
        <button style={{ width: "100%" }}>{kayit ? "Hesap oluştur" : "Giriş yap"}</button>
      </form>
      <p className="muted" style={{ marginTop: 16 }}>
        {kayit ? <>Hesabın var mı? <Link href="/giris">Giriş yap</Link></> : <>Hesabın yok mu? <Link href="/giris?mod=kayit">Ücretsiz dene</Link></>}
      </p>
    </div>
  );
}
