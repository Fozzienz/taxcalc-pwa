# DeductaRoo — Head Metadata, PWA Manifest & Theme Tokens

Use these snippets when wiring the brand assets from `/public/` during **Section 1** and **Section 2**.

## 1. Next.js App Router (`app/layout.tsx` metadata)

```ts
import type { Metadata, Viewport } from 'next';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0A0F1E' },
    { media: '(prefers-color-scheme: light)', color: '#0A0F1E' },
  ],
};

export const metadata: Metadata = {
  title: {
    default: 'DeductaRoo — Australian Tax Deduction Log',
    template: '%s | DeductaRoo',
  },
  description:
    'Log receipts, WFH hours, vehicle mileage, and depreciating assets ready for myTax — privately with zero-knowledge encryption.',
  manifest: '/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-light-32x32.png', sizes: '32x32', type: 'image/png', media: '(prefers-color-scheme: light)' },
      { url: '/favicon-light-48x48.png', sizes: '48x48', type: 'image/png', media: '(prefers-color-scheme: light)' },
      { url: '/favicon-dark-32x32.png', sizes: '32x32', type: 'image/png', media: '(prefers-color-scheme: dark)' },
      { url: '/favicon-dark-48x48.png', sizes: '48x48', type: 'image/png', media: '(prefers-color-scheme: dark)' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'DeductaRoo — Australian Tax Deduction Log',
    description: 'Zero-knowledge Australian tax deduction, receipt, WFH, mileage & asset logger.',
    url: 'https://deductaroo.com.au',
    siteName: 'DeductaRoo',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'DeductaRoo — Australian Tax Deduction Log' }],
    locale: 'en_AU',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DeductaRoo — Australian Tax Deduction Log',
    description: 'Log receipts, WFH hours, mileage & assets ready for myTax — privately.',
    images: ['/og-image.png'],
  },
};
```

## 2. Standard HTML `<head>` Fallback (Pages Router / Vite / Static HTML)

```html
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-light-32x32.png" media="(prefers-color-scheme: light)" />
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-light-48x48.png" media="(prefers-color-scheme: light)" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-dark-32x32.png" media="(prefers-color-scheme: dark)" />
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-dark-48x48.png" media="(prefers-color-scheme: dark)" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />
<meta name="theme-color" content="#0A0F1E" />
<meta property="og:image" content="/og-image.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
```

## 3. Dual-Theme CSS Token Starter (`globals.css`)

```css
:root {
  /* Modern Default Dark Fintech Theme */
  --dr-bg-canvas: #070d19;
  --dr-bg-surface: #0d1626;
  --dr-bg-elevated: #111d32;
  --dr-border: rgba(56, 189, 248, 0.22);
  --dr-accent-primary: #22d3ee;
  --dr-accent-secondary: #38bdf8;
  --dr-accent-success: #10b981;
  --dr-accent-warm: #d97757;
  --dr-text-primary: #f8fafc;
  --dr-text-muted: #94a3b8;
  --dr-glow-card: 0 0 0 1px rgba(56, 189, 248, 0.16);
}

html[data-theme="retro"] {
  /* 80s Fluoro / Synthwave Neon Theme */
  --dr-bg-canvas: #0a0b1a;
  --dr-bg-surface: #111328;
  --dr-bg-elevated: #181a38;
  --dr-border: rgba(0, 240, 255, 0.42);
  --dr-accent-primary: #00f0ff;
  --dr-accent-secondary: #ff2a85;
  --dr-accent-success: #39ff14;
  --dr-accent-warm: #ffd166;
  --dr-text-primary: #ffffff;
  --dr-text-muted: #c4b5fd;
  --dr-glow-card: 0 0 18px rgba(0, 240, 255, 0.16), 0 0 0 1px rgba(255, 42, 133, 0.35);
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```
