import Link from "next/link";
import { requireStudio, access } from "@/lib/studio";
import { logout } from "@/app/giris/actions";
import Logo from "../Logo";

const tabs = [
  ["/app", "Panel"],
  ["/app/takvim", "Takvim"],
  ["/app/teslim", "Teslim panosu"],
  ["/app/musteriler", "Müşteriler"],
  ["/app/paketler", "Paketler"],
  ["/app/ekip", "Ekip ve salon"],
  ["/app/odemeler", "Tahsilat"],
  ["/app/ayarlar", "Ayarlar"],
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { studio, user } = await requireStudio();
  const a = access(studio);
  return (
    <>
      <header className="bar">
        <div className="wrap">
          <div className="top">
            <div>
              <Logo />
              <div style={{ fontSize: 14, opacity: 0.85 }}>{studio.name}</div>
            </div>
            <form action={logout} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13 }}>
              <span style={{ opacity: 0.8 }}>{user.email}</span>
              <button className="ghost" style={{ minHeight: 36, padding: "6px 12px" }}>Çıkış</button>
            </form>
          </div>
          <nav className="tabs">{tabs.map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav>
        </div>
      </header>
      <main className="wrap">
        {!a.paid && a.active && (
          <div className="note">Ücretsiz denemende {a.trialLeft} gün kaldı. <Link href="/app/ayarlar">Plan seç</Link></div>
        )}
        {!a.active && (
          <div className="note warn">Deneme süren doldu; veriler yalnızca görüntülenebilir; online gün alma, sözleşme onayı, fotoğraf seçimi ve ekip sayfası kapalı. <Link href="/app/ayarlar">Plan seçerek devam et</Link></div>
        )}
        {children}
      </main>
    </>
  );
}
