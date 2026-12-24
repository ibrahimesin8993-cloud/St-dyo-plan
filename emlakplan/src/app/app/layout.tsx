import Link from "next/link";
import { requireOffice, access } from "@/lib/office";
import { logout } from "@/app/giris/actions";
import Logo from "../Logo";

// Üçüncü değer: yalnızca yönetim görür (danışman görmez)
const tabs: [string, string, boolean][] = [
  ["/app", "Panel", false],
  ["/app/portfoy", "Portföy", false],
  ["/app/musteriler", "Müşteriler", false],
  ["/app/eslesmeler", "Eşleşmeler", false],
  ["/app/gosterimler", "Gösterimler", false],
  ["/app/islemler", "İşlemler", true],
  ["/app/danismanlar", "Danışmanlar", true],
  ["/app/ayarlar", "Ayarlar", true],
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { office, user, admin } = await requireOffice();
  const a = access(office);
  return (
    <>
      <header className="bar">
        <div className="wrap">
          <div className="top">
            <div>
              <Logo />
              <div style={{ fontSize: 14, opacity: 0.85 }}>{office.name}</div>
            </div>
            <form action={logout} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13 }}>
              <span style={{ opacity: 0.8, overflowWrap: "anywhere" }}>{user.email}</span>
              <button className="ghost" style={{ minHeight: 36, padding: "6px 12px" }}>Çıkış</button>
            </form>
          </div>
          <nav className="tabs">{tabs.filter(([, , o]) => admin || !o).map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav>
        </div>
      </header>
      <main className="wrap">
        {admin && !a.paid && a.active && (
          <div className="note">Ücretsiz denemende {a.trialLeft} gün kaldı. <Link href="/app/ayarlar">Plan seç</Link></div>
        )}
        {!a.active && (
          <div className="note warn">Deneme süren doldu; veriler yalnızca görüntülenebilir, online portföy ve müşteri sayfaları kapalı. {admin && <Link href="/app/ayarlar">Plan seçerek devam et</Link>}</div>
        )}
        {children}
      </main>
    </>
  );
}
