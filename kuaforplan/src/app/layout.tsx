import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "./globals.css";


export const metadata: Metadata = {
  title: "KuaförPlan · Kuaför ve berberler için randevu, personel ve prim takibi",
  description: "Personel bazlı randevu takvimi, online randevu sayfası, WhatsApp hatırlatma, prim hesabı, sadakat kartı ve borç takibi. KVKK'ya uygun, tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
