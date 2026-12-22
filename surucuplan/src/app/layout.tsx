import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "./globals.css";


export const metadata: Metadata = {
  title: "SürücüPlan · Sürücü kursu takip programı",
  description: "Kursiyer dosyası, direksiyon dersi takvimi, sınav tarihleri, taksit takibi ve WhatsApp hatırlatma. Sürücü kursları için tek ekran.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
