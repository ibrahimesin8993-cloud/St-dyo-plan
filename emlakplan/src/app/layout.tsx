import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";

export const metadata: Metadata = {
  title: "EmlakPlan · Emlak ofisi portföy ve müşteri takibi",
  description: "Portföy, müşteri talebi, otomatik eşleştirme, yer gösterme randevusu ve hizmet bedeli takibi. Emlak ofisleri için tek ekran.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
