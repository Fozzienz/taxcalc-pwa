import type { UiTheme } from "@/lib/display";

/** Path for a themed file in `public/assets`. Retro has no horizontal or mark logo. */
export function getThemeAsset(theme: UiTheme, relativePath: string): string {
  const file = relativePath.replace(/^\/+/, "");
  return `/assets/${theme}/${file}`;
}

export function headerLogo(theme: UiTheme, compact: boolean): string {
  if (theme === "retro") return getThemeAsset("retro", "logo-synthwave.svg");
  return getThemeAsset("default", compact ? "logo-mark.svg" : "logo-horizontal.svg");
}

export function stackedLogo(theme: UiTheme): string {
  return getThemeAsset(theme, "logo.svg");
}
