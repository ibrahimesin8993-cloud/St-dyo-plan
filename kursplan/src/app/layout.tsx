import type { Metadata } from "next";
// Yazı tipleri paketten gelir; derleme sırasında Google Fonts'a bağlanmak gerekmez.
import "@fontsource-variable/inter";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "./globals.css";


export const metadata: Metadata = {
  title: "KursPlan · Kurs, etüt merkezi ve özel ders için öğrenci takibi",
  description: "Sınıf ve grup programı, öğrenci-veli kartı, yoklama, aylık taksit takibi, online ön kayıt sayfası ve veliye WhatsApp bildirimi. KVKK'ya uygun, tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
