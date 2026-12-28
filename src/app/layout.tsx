import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Geist, Geist_Mono, Noto_Sans_Gujarati } from "next/font/google";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-geist-mono",
  display: "swap",
});

const notoSansGujarati = Noto_Sans_Gujarati({
  subsets: ["gujarati"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-gujarati",
  display: "swap",
  preload: false,
});

const resolvedSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "https://rajkot-bus.vercel.app");

const SITE_DESCRIPTION =
  "Minimal, offline-ready route planner, departure boards, and vector map for Rajkot RMTS & BRTS buses. 150 routes, 760 stops, English & Gujarati.";

export const metadata: Metadata = {
  metadataBase: new URL(resolvedSiteUrl),
  applicationName: "Rajkot Bus",
  title: {
    default: "Rajkot Bus — RMTS & BRTS Route Planner",
    template: "%s · Rajkot Bus",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "Rajkot Bus",
    "RMTS",
    "BRTS",
    "Rajkot city bus",
    "Rajkot bus route planner",
    "Rajkot bus timetable",
    "Rajkot Rajpath Limited",
    "RRL GTFS",
    "રાજકોટ બસ",
    "transit map",
    "offline PWA",
  ],
  authors: [{ name: "HetPatel0", url: "https://github.com/HetPatel0" }],
  creator: "HetPatel0",
  category: "travel",
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Rajkot Bus",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "Rajkot Bus — RMTS & BRTS Route Planner",
    description: SITE_DESCRIPTION,
    url: "/",
    type: "website",
    siteName: "Rajkot Bus",
    locale: "en_IN",
    alternateLocale: ["gu_IN"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Rajkot Bus — RMTS & BRTS Route Planner",
    description: SITE_DESCRIPTION,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Rajkot Bus",
  alternateName: "રાજકોટ બસ",
  url: resolvedSiteUrl,
  description: SITE_DESCRIPTION,
  applicationCategory: "TravelApplication",
  operatingSystem: "Any",
  inLanguage: ["en", "gu"],
  isAccessibleForFree: true,
  areaServed: {
    "@type": "City",
    name: "Rajkot",
    addressRegion: "Gujarat",
    addressCountry: "IN",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#111110" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const themeInitScript = `(function(){try{var t=localStorage.getItem('rajkot-bus:theme:v1');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);var l=localStorage.getItem('rajkot-bus:lang:v1');if(l==='gu'||l==='en'){document.documentElement.lang=l;}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable} ${notoSansGujarati.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="dns-prefetch" href="https://tiles.openfreemap.org" />
        <link
          rel="preconnect"
          href="https://tiles.openfreemap.org"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/transit-data.json"
          as="fetch"
          crossOrigin="anonymous"
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="font-sans min-h-dvh bg-canvas text-ink antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
