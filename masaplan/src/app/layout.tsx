import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource/young-serif";
import "./globals.css";

export const metadata: Metadata = {
  title: "MasaPlan · Restoran, kafe ve meyhane masa rezervasyon programı",
  description: "Masa planı, online rezervasyon sayfası, WhatsApp teyit ve gelmeyen misafir takibi. Tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
