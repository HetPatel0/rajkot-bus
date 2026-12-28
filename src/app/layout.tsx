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

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: {
    default: "Rajkot Bus",
    template: "%s · Rajkot Bus",
  },
  description:
    "Minimal, offline-ready route planner, departure boards, and vector map for Rajkot RMTS & BRTS buses.",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Rajkot Bus",
    description:
      "Minimal, offline-ready route planner, departure boards, and vector map for Rajkot RMTS & BRTS buses.",
    type: "website",
    siteName: "Rajkot Bus",
  },
  twitter: {
    card: "summary",
    title: "Rajkot Bus",
    description:
      "Minimal, offline-ready route planner, departure boards, and vector map for Rajkot RMTS & BRTS buses.",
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
      </head>
      <body className="font-sans min-h-dvh bg-canvas text-ink antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
