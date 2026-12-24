import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "./globals.css";


export const metadata: Metadata = {
  title: "GüzellikPlan · Güzellik merkezi, lazer ve cilt bakım salonları için randevu ve paket takibi",
  description: "Oda ve cihaz takvimi, seans paketleri, online randevu sayfası, uygulama notları, ödemeler ve WhatsApp hatırlatma. KVKK'ya uygun, tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
