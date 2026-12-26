import type { Metadata, Viewport } from "next";
import { Oxanium, Plus_Jakarta_Sans, Space_Mono } from "next/font/google";
import { ViewportLock } from "@/components/ViewportLock";
import "./globals.css";

const fontSans = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sans", display: "swap" });
/* Retro only, so they are not fetched ahead of time for the Default look. */
const fontRetro = Oxanium({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-retro", display: "swap", preload: false });
const fontMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-mono", display: "swap", preload: false });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://taxcalc-pwa.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "DeductaRoo — Australian Tax Deduction Log",
    template: "%s | DeductaRoo",
  },
  description:
    "Log receipts, working-from-home hours, vehicle kilometres, and depreciating assets for myTax. Records are encrypted on this device before they are stored.",
  applicationName: "DeductaRoo",
  appleWebApp: {
    capable: true,
    title: "DeductaRoo",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-light-32x32.png", sizes: "32x32", type: "image/png", media: "(prefers-color-scheme: light)" },
      { url: "/favicon-light-48x48.png", sizes: "48x48", type: "image/png", media: "(prefers-color-scheme: light)" },
      { url: "/favicon-dark-32x32.png", sizes: "32x32", type: "image/png", media: "(prefers-color-scheme: dark)" },
      { url: "/favicon-dark-48x48.png", sizes: "48x48", type: "image/png", media: "(prefers-color-scheme: dark)" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "DeductaRoo — Australian Tax Deduction Log",
    description: "Private Australian tax deduction log for receipts, working-from-home hours, kilometres, and assets.",
    url: "/",
    siteName: "DeductaRoo",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "DeductaRoo — Australian Tax Deduction Log" }],
    locale: "en_AU",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "DeductaRoo — Australian Tax Deduction Log",
    description: "Log receipts, working-from-home hours, kilometres, and assets for myTax, privately.",
    images: ["/og-image.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#070c18",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-AU" className={`${fontSans.variable} ${fontRetro.variable} ${fontMono.variable} h-full`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var u=localStorage.getItem('taxtrack_ui_theme');var retro=u==='retro';var t=localStorage.getItem('taxtrack_theme');var d=retro||t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';if(retro)document.documentElement.setAttribute('data-theme','retro');else document.documentElement.removeAttribute('data-theme');var s=localStorage.getItem('taxtrack_text_scale');document.documentElement.style.fontSize=s==='small'?'14px':s==='large'?'18px':'16px';}catch(e){document.documentElement.classList.add('dark');}})();`,
          }}
        />
      </head>
      <body className="min-h-full bg-ink font-sans text-paper antialiased">
        <ViewportLock />
        {children}
      </body>
    </html>
  );
}
