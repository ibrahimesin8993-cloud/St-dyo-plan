import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource-variable/roboto-slab";
import "./globals.css";

export const metadata: Metadata = {
  title: "BüroPlan · Mali müşavir ve avukat büro programı",
  description: "Beyanname ve duruşma takvimi, evrak takibi, aylık ücret ve tahsilat. Tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
