"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Salon ekranı açık kalınca dakikada bir kendini yeniler (form yazarken bekler) */
export default function Refresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? "")) router.refresh();
    }, 60_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
