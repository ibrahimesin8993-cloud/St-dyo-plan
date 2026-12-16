import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";

const body = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-body" });
const head = Outfit({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--font-head" });

export const metadata: Metadata = {
  title: "StüdyoPlan · Pilates ve butik stüdyo yönetimi",
  description: "Üyeler, ders paketleri, rezervasyon ve ödemeler tek ekranda. Pilates, yoga ve butik fitness stüdyoları için.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${body.variable} ${head.variable}`}>
      <body>{children}</body>
    </html>
  );
}
