import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource-variable/gabarito";
import "./globals.css";

export const metadata: Metadata = {
  title: "PansiyonPlan · Pansiyon, butik otel ve bungalov rezervasyon programı",
  description: "Oda takvimi, komisyonsuz online rezervasyon sayfası, kapora ve KBS takibi. Tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
