import type { UiTheme } from "@/lib/display";

/** Path for a themed file in `public/assets`. Each look uses the same file names. */
export function getThemeAsset(theme: UiTheme, relativePath: string): string {
  const file = relativePath.replace(/^\/+/, "");
  return `/assets/${theme}/${file}`;
}

/** The header keeps the DeductaRoo wordmark. The mark is only used if a caller asks for the compact file. */
export function headerLogo(theme: UiTheme, compact: boolean): string {
  return getThemeAsset(theme, compact ? "logo-mark.svg" : "logo-horizontal.svg");
}

export function stackedLogo(theme: UiTheme): string {
  return getThemeAsset(theme, "logo.svg");
}
