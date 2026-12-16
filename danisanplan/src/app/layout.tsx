import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";

const body = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-body" });
const head = Outfit({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--font-head" });

export const metadata: Metadata = {
  title: "DanışanPlan · Diyetisyen, psikolog ve fizyoterapist için danışan takibi",
  description: "Randevu takvimi, online randevu sayfası, seans notları, ölçüm takibi, ödemeler ve WhatsApp hatırlatma. KVKK'ya uygun, tek ekranda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${body.variable} ${head.variable}`}>
      <body>{children}</body>
    </html>
  );
}
