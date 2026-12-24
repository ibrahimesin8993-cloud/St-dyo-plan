import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "./globals.css";


export const metadata: Metadata = {
  title: "ServisPlan · Oto servis, lastikçi ve oto yıkama için iş emri ve randevu",
  description: "Plaka ile araç kartı, iş emri, parça ve işçilik, teklif onayı, bakım hatırlatma, online randevu ve WhatsApp. KVKK'ya uygun, tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
