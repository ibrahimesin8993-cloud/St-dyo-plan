import Link from "next/link";
import { requireSchool, access } from "@/lib/school";
import { logout } from "@/app/giris/actions";
import Logo from "../Logo";

// Üçüncü değer: yalnızca büro görür (usta öğretici görmez)
const tabs: [string, string, boolean][] = [
  ["/app", "Panel", false],
  ["/app/takvim", "Direksiyon takvimi", false],
  ["/app/kursiyerler", "Kursiyerler", false],
  ["/app/sinavlar", "Sınavlar", true],
  ["/app/odemeler", "Ödemeler", true],
  ["/app/tanimlar", "Tanımlar", true],
  ["/app/ayarlar", "Ayarlar", true],
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { school, user, office } = await requireSchool();
  const a = access(school);
  return (
    <>
      <header className="bar">
        <div className="wrap">
          <div className="top">
            <div>
              <Logo />
              <div style={{ fontSize: 14, opacity: 0.85 }}>{school.name}</div>
            </div>
            <form action={logout} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13 }}>
              <span style={{ opacity: 0.8 }}>{user.email}</span>
              <button className="ghost" style={{ minHeight: 36, padding: "6px 12px" }}>Çıkış</button>
            </form>
          </div>
          <nav className="tabs">{tabs.filter(([, , o]) => office || !o).map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav>
        </div>
      </header>
      <main className="wrap">
        {office && !a.paid && a.active && (
          <div className="note">Ücretsiz denemende {a.trialLeft} gün kaldı. <Link href="/app/ayarlar">Plan seç</Link></div>
        )}
        {!a.active && (
          <div className="note warn">Deneme süren doldu; veriler yalnızca görüntülenebilir, online ön kayıt ve kursiyer sayfaları kapalı. <Link href="/app/ayarlar">Plan seçerek devam et</Link></div>
        )}
        {children}
      </main>
    </>
  );
}
