import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource-variable/rubik";
import "./globals.css";

export const metadata: Metadata = {
  title: "TemizlikPlan · Temizlik şirketi programı",
  description: "Ekip ve iş planı, adres kartları, periyodik iş, online talep ve tahsilat. Tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
