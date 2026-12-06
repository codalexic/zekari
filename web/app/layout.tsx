import type { Metadata } from "next";
import { LangProvider } from "@/lib/lang";
import "./globals.css";
import "./motion.css";
import "./materials.css";

export const metadata: Metadata = {
  title: "Zekari — ზეკარი",
  description: "The gate every agent payment must pass.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ka">
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
