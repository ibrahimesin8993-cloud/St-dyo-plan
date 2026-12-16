import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";

const body = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-body" });
const head = Outfit({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--font-head" });

export const metadata: Metadata = {
  title: "KursPlan · Kurs, etüt merkezi ve özel ders için öğrenci takibi",
  description: "Sınıf ve grup programı, öğrenci-veli kartı, yoklama, aylık taksit takibi, online ön kayıt sayfası ve veliye WhatsApp bildirimi. KVKK'ya uygun, tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${body.variable} ${head.variable}`}>
      <body>{children}</body>
    </html>
  );
}
