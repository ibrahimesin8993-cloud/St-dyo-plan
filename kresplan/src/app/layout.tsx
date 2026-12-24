import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource-variable/baloo-2";
import "./globals.css";


export const metadata: Metadata = {
  title: "KreşPlan · Kreş ve anaokulu takip programı",
  description: "Çocuk ve veli kartı, günlük yoklama, gün raporu, aidat takibi ve veli duyuruları. Kreş, anaokulu ve gündüz bakımevleri için tek ekran.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
