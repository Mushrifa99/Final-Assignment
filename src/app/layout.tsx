import type { Metadata, Viewport } from "next";
import { DM_Sans, Outfit } from "next/font/google";
// @ts-ignore Next.js handles global CSS imports at build time.
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { CartProvider } from "@/context/CartContext";
import AIChatWidget from "@/components/AIChatWidget";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});
const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "GreenMarket | Digital products marketplace",
    template: "%s | GreenMarket",
  },
  description:
    "Buy ebooks, courses, templates and design services from independent creators. Instant digital download.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#02100a",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${outfit.variable} ${dmSans.variable}`}>
      <body>
        <CartProvider>
          <Header />
          <main>{children}</main>
          <Footer />
          <AIChatWidget />
        </CartProvider>
      </body>
    </html>
  );
}
