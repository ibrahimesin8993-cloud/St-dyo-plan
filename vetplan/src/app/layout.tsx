import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "./globals.css";


export const metadata: Metadata = {
  title: "VetPlan · Veteriner kliniği ve pet kuaför için hasta takibi",
  description: "Hayvan kartı, aşı takvimi ve WhatsApp hatırlatma, muayene notu, online randevu, pet kuaför takvimi ve borç takibi. KVKK'ya uygun, tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
