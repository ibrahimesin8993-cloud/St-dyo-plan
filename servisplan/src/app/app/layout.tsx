import Link from "next/link";
import { requireShop, access } from "@/lib/shop";
import { logout } from "@/app/giris/actions";

const tabs = [
  ["/app", "Panel"],
  ["/app/takvim", "Takvim"],
  ["/app/is-emirleri", "İş emirleri"],
  ["/app/araclar", "Araçlar"],
  ["/app/musteriler", "Müşteriler"],
  ["/app/hizmetler", "Hizmetler"],
  ["/app/odemeler", "Ödemeler"],
  ["/app/ayarlar", "Ayarlar"],
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { shop, user } = await requireShop();
  const a = access(shop);
  return (
    <>
      <header className="bar">
        <div className="wrap">
          <div className="top">
            <div>
              <Link href="/app" className="logo">Servis<b>Plan</b></Link>
              <div style={{ fontSize: 14, opacity: 0.85 }}>{shop.name}</div>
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
          <div className="note warn">Deneme süren doldu; veriler yalnızca görüntülenebilir ve online randevu sayfan kapalı. <Link href="/app/ayarlar">Plan seçerek devam et</Link></div>
        )}
        {children}
      </main>
    </>
  );
}
