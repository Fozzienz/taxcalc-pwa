import type { UiTheme } from "@/lib/display";

/** Path for a themed file in `public/assets`. Both looks use the same file names. */
export function getThemeAsset(theme: UiTheme, relativePath: string): string {
  const file = relativePath.replace(/^\/+/, "");
  return `/assets/${theme}/${file}`;
}

/** The mark is only for a screen under 360px. Everything wider gets the horizontal logo. */
export function headerLogo(theme: UiTheme, compact: boolean): string {
  return getThemeAsset(theme, compact ? "logo-mark.svg" : "logo-horizontal.svg");
}

export function stackedLogo(theme: UiTheme): string {
  return getThemeAsset(theme, "logo.svg");
}
