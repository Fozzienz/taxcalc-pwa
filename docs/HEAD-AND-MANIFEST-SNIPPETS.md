# DeductaRoo — Head Metadata, Header Logo Sizing & 1987 Retro Theme Tokens

## 1. Header Logo Sizing (Fixes Small / Hard-to-Read Logo on Mobile & Desktop)
Both themes now share identical 1:1 filenames under `/public/assets/{default,retro}/`:
- `logo-horizontal.svg` — Primary header lockup (`h-10 sm:h-12 w-auto max-w-[185px] sm:max-w-[235px]`)
- `logo-mark.svg` — Compact icon-only fallback for ultra-narrow `< 360px` viewports (`h-9 w-9`)
- `logo.svg` — Stacked hero lockup for Login, Sign-up, and Splash screens (`h-28 sm:h-32 w-auto`)

```tsx
// Example Navbar Brand Lockup
const themeFolder = uiTheme === 'retro' ? 'retro' : 'default';

<Link href="/" className="flex items-center shrink-0">
  {/* Compact mark only on tiny <360px screens */}
  <img
    src={`/assets/${themeFolder}/logo-mark.svg`}
    alt="DeductaRoo"
    className="h-9 w-9 min-[360px]:hidden object-contain"
  />
  {/* Wide, high-contrast horizontal lockup on mobile >=360px & desktop */}
  <img
    src={`/assets/${themeFolder}/logo-horizontal.svg`}
    alt="DeductaRoo"
    className="hidden min-[360px]:block h-10 sm:h-12 w-auto max-w-[185px] sm:max-w-[235px] object-contain"
  />
</Link>
```

## 2. Dual-Theme Fonts (`app/layout.tsx`)
```tsx
import { Plus_Jakarta_Sans, Oxanium, Space_Mono } from 'next/font/google';

const fontSans = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-sans' });
const fontRetro = Oxanium({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-retro' });
const fontMono = Space_Mono({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-mono' });
```

## 3. 1987 Hot-Pink & Electric-Cyan Retro CSS Tokens (`globals.css`)
```css
:root {
  --dr-font-body: var(--font-sans), system-ui, sans-serif;
  --dr-font-display: var(--font-sans), system-ui, sans-serif;
  --dr-font-figure: var(--font-sans), system-ui, sans-serif;
}

html[data-theme="retro"] {
  --dr-font-display: var(--font-retro), var(--font-sans), sans-serif;
  --dr-font-figure: var(--font-mono), ui-monospace, monospace;
  --dr-bg-canvas: #090718;
  --dr-bg-card: #120e2b;
  --dr-neon-pink: #ff2a85;
  --dr-neon-cyan: #00f0ff;
  --dr-neon-lime: #39ff14;
}

.dr-heading { font-family: var(--dr-font-display); }
.dr-figure { font-family: var(--dr-font-figure); font-variant-numeric: tabular-nums; }

/* Subtle 1987 VHS perspective grid + scanline overlay on Retro surfaces */
html[data-theme="retro"] .dr-retro-surface {
  background-color: var(--dr-bg-card);
  background-image:
    linear-gradient(rgba(255, 42, 133, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 240, 255, 0.06) 1px, transparent 1px);
  background-size: 28px 28px;
  border: 1.5px solid rgba(255, 42, 133, 0.65);
  box-shadow: 0 0 18px rgba(255, 42, 133, 0.22), inset 0 0 14px rgba(0, 240, 255, 0.14);
}
```
