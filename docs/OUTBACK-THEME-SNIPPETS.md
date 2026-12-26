# DeductaRoo — Outback Australia Theme (`outback`) Tokens & Wiring

## 1. Add `'outback'` to `public/assets/manifest.json`
Add `"outback"` to `"themes": ["default", "retro", "outback"]` and ensure `"coreAssets"` maps:
```json
"coreAssets": {
  "logo": "logo.svg",
  "logoHorizontal": "logo-horizontal.svg",
  "logoMark": "logo-mark.svg",
  "logoAltRetro": "logo-synthwave.svg",
  "mascot": "mascot.svg",
  "car": "car.svg"
}
```
All 21 SVGs in `/public/assets/outback/` match the exact filenames in `/public/assets/default/` and `/public/assets/retro/` 1:1.

## 2. Outback Australia CSS Tokens (`globals.css`)
```css
html[data-theme="outback"] {
  --dr-font-display: var(--font-sans), system-ui, sans-serif;
  --dr-font-figure: var(--font-sans), system-ui, sans-serif;

  --dr-bg-canvas: #120e0b;          /* Deep Ironbark Charcoal */
  --dr-bg-surface: #1b1511;         /* Warm Bush Slate */
  --dr-bg-elevated: #241c16;        /* Elevated Timber Card */
  --dr-border: rgba(217, 107, 67, 0.48);
  --dr-accent-primary: #d96b43;     /* Red-Earth Terracotta */
  --dr-accent-secondary: #eab308;   /* Golden Ochre */
  --dr-accent-success: #4ade80;     /* Eucalyptus Sage Green */
  --dr-text-primary: #fefce8;       /* Warm Cream White */
  --dr-text-muted: #d6c7b8;         /* Sandstone Muted */
  --dr-glow-card: 0 0 0 1px rgba(217, 107, 67, 0.35), 0 8px 24px rgba(0, 0, 0, 0.45);
}

/* Subtle topographic contour pattern on Outback surfaces */
html[data-theme="outback"] .dr-theme-surface {
  background-color: var(--dr-bg-surface);
  background-image:
    radial-gradient(circle at 18% 22%, rgba(217, 107, 67, 0.08), transparent 48%),
    radial-gradient(circle at 82% 78%, rgba(234, 179, 8, 0.06), transparent 52%);
  border: 1.5px solid var(--dr-border);
  box-shadow: var(--dr-glow-card);
}

/* Terracotta-to-Ochre progress bar fill */
html[data-theme="outback"] .dr-progress-fill {
  background: linear-gradient(90deg, #d96b43 0%, #eab308 100%);
}
```

## 3. Marketing Site Preview Assets
Two high-resolution theme preview images are included in `/public/marketing/`:
- `/marketing/outback-mileage-preview.png` (Red-dirt 4x4 ute mileage highway + Australian distance road signs)
- `/marketing/outback-summary-preview.png` (Outback Summary dashboard with topographic background)
