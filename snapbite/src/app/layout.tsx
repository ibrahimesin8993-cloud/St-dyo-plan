import type { Metadata, Viewport } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { TabBar } from "@/components/TabBar";

export const metadata: Metadata = {
  title: "Snapbite: snap a meal, see the calories",
  description: "Take a photo of your meal. Snapbite estimates calories and macros in seconds and gives you one simple tip.",
  appleWebApp: { capable: true, title: "Snapbite", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F9FAFB",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StoreProvider>
          <div className="app">
            <main className="screen">{children}</main>
            <TabBar />
          </div>
        </StoreProvider>
      </body>
    </html>
  );
}
