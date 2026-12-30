import Link from "next/link";
import { requireOffice, access } from "@/lib/office";
import { logout } from "@/app/giris/actions";
import { hasLaw, hasTax } from "@/lib/util";
import Logo from "../Logo";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { office, user } = await requireOffice();
  const a = access(office), tax = hasTax(office.kind), law = hasLaw(office.kind);
  const tabs: [string, string, boolean][] = [
    ["/app", "Panel", true], ["/app/takvim", "Takvim", true], ["/app/beyanname", "Beyannameler", tax], ["/app/evrak", "Evrak", tax], ["/app/dosyalar", "Dosyalar", law], ["/app/muvekkiller", "Müvekkiller", true],
    ["/app/ucretler", "Ücretler", true], ["/app/gorusmeler", "Görüşmeler", true], ["/app/ekip", "Ekip ve tatil", true], ["/app/ayarlar", "Ayarlar", true],
  ];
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
              <span style={{ opacity: 0.8 }}>{user.email}</span>
              <button className="ghost" style={{ minHeight: 36, padding: "6px 12px" }}>Çıkış</button>
            </form>
          </div>
          <nav className="tabs">{tabs.filter((t) => t[2]).map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav>
        </div>
      </header>
      <main className="wrap">
        {!a.paid && a.active && (
          <div className="note">Ücretsiz denemende {a.trialLeft} gün kaldı. <Link href="/app/ayarlar">Plan seç</Link></div>
        )}
        {!a.active && (
          <div className="note warn">Deneme süren doldu; veriler yalnızca görüntülenebilir. Yeni beyanname ve ücret satırı açılmaz, online görüşme talebi kapalı. <Link href="/app/ayarlar">Plan seçerek devam et</Link></div>
        )}
        {children}
      </main>
    </>
  );
}
