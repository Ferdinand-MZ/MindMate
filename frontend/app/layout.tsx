import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";

import "./globals.css";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { MobileBottomNav } from "@/components/mobile-nav";
import { Toaster } from "@/components/ui/toaster";
import { Providers } from "@/components/providers";
import { SOSWrapper } from "@/components/crisis/sos-wrapper";
import { ErrorBoundary } from "@/components/error-boundary";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "MindMate — Ruang Aman untuk Ketenangan Pikiranmu",
  description:
    "Pendamping kesehatan mental berbasis AI dan Machine Learning yang hangat, pribadi, dan menenangkan.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: ["/favicon.svg"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${jakarta.variable} ${inter.variable} font-sans antialiased bg-background text-foreground`}
      >
        <Providers>
          <Header />
          <main className="min-h-screen pb-16 md:pb-0">
            <ErrorBoundary>{children}</ErrorBoundary>
          </main>
          <Footer />
          <MobileBottomNav />
          <Toaster />
          <SOSWrapper />
        </Providers>
      </body>
    </html>
  );
}
