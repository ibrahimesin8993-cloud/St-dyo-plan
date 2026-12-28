import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource-variable/archivo";
import "./globals.css";

export const metadata: Metadata = {
  title: "UstaPlan · Tesisat, klima ve tadilat programı",
  description: "Teklif, iş emri, saha ekibi takvimi, malzeme ve garanti takibi. Tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
