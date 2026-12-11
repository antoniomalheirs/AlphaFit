import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import "./globals.css";
import AppSessionProvider from "@/components/SessionProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ui/toast";
import { MeProvider } from "@/components/MeProvider";
import { SpeedInsights } from "@vercel/speed-insights/next"
import { Analytics } from '@vercel/analytics/next';
import NextTopLoader from "nextjs-toploader";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { InitialSync } from "@/components/InitialSync";
import ServiceWorkerUpdater from "@/components/ServiceWorkerUpdater";
import { NetworkErrorToastProvider } from "@/hooks/useNetworkErrorToast";
import { MotionPreferences } from "@/components/MotionPreferences";
import Script from "next/script";
import { headers } from "next/headers";

// Load Inter font with multiple weights for professional typography
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

// Viewport export separado (Next.js 14+)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Keep pinch-to-zoom available for users who need magnification.
  themeColor: "#10b981",
};

export const metadata: Metadata = {
  title: "AlphaFit - Personal Trainer",
  description: "Plataforma de gestão para personal trainers - Treino & Planejamento Fitness",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AlphaFit",
  },
  icons: {
    icon: "/AppIconSec.ico",
    apple: "/AppIcon.ico",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="pt-BR" suppressHydrationWarning className={inter.variable} style={{ overflowX: "hidden", width: "100%" }}>
      <head>
        {/* Preconnect to Google Fonts for faster font loading */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body
        className="font-sans antialiased bg-background text-foreground"
        style={{ overflowX: "hidden", width: "100%" }}
      >
        <NextTopLoader
          color="#22c55e"
          initialPosition={0.08}
          crawlSpeed={200}
          height={3}
          crawl={true}
          showSpinner={false}
          easing="ease"
          speed={200}
          shadow="0 0 10px #22c55e,0 0 5px #22c55e"
        />
        <Script
          id="alphafit-theme-initializer"
          strategy="beforeInteractive"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var stored = window.localStorage.getItem('alphit-theme');
                  var theme = stored === 'dark' || stored === 'light' ? stored : 'light';
                  document.documentElement.setAttribute('data-theme', theme);
                } catch (e) {}
              })();
            `,
          }}
        />

        <MotionPreferences>
          <ThemeProvider>
            <AppSessionProvider>
              <MeProvider>
                <ToastProvider>
                  <Suspense fallback={null}>
                    <OfflineIndicator />
                    <NetworkErrorToastProvider />
                    <InitialSync />
                    <ServiceWorkerUpdater />
                    {children}
                    <SpeedInsights />
                    <Analytics />
                  </Suspense>
                </ToastProvider>
              </MeProvider>
            </AppSessionProvider>
          </ThemeProvider>
        </MotionPreferences>
      </body>
    </html>
  );
}
