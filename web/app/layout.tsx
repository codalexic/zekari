import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { LangProvider } from "@/lib/lang";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Zekari — სავაჭრო აგენტი და ფარი",
  description: "Georgian shopping agent bounded by on-chain spending mandates and Zekari Shield.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ka" className={`${spaceGrotesk.variable} ${inter.variable}`}>
      <body className="min-h-screen bg-paper font-sans text-ink antialiased selection:bg-lime selection:text-ink">
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
