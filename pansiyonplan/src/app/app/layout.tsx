import Link from "next/link";
import { requireInn, access } from "@/lib/inn";
import { logout } from "@/app/giris/actions";
import Logo from "../Logo";

const tabs = [
  ["/app", "Panel"],
  ["/app/takvim", "Oda takvimi"],
  ["/app/kbs", "KBS listesi"],
  ["/app/misafirler", "Misafirler"],
  ["/app/odalar", "Odalar ve fiyatlar"],
  ["/app/odemeler", "Ödemeler"],
  ["/app/ayarlar", "Ayarlar"],
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { inn, user } = await requireInn();
  const a = access(inn);
  return (
    <>
      <header className="bar">
        <div className="wrap">
          <div className="top">
            <div>
              <Logo />
              <div style={{ fontSize: 14, opacity: 0.85 }}>{inn.name}</div>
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
          <div className="note warn">Deneme süren doldu; veriler yalnızca görüntülenebilir ve online rezervasyon sayfan kapalı. <Link href="/app/ayarlar">Plan seçerek devam et</Link></div>
        )}
        {children}
      </main>
    </>
  );
}
