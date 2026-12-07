import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import AgeGate from "@/components/AgeGate";
import { CartProvider } from "@/lib/cart-context";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Nguni Kush — Private Botanical Wellness Collective",
    template: "%s · Nguni Kush",
  },
  description:
    "A private, members-only botanical wellness and lifestyle collective in South Africa. Adults 18+ only.",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#07140d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA" className={`${fraunces.variable} ${inter.variable}`}>
      <body>
        <AgeGate />
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
