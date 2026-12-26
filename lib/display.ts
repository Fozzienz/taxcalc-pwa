export type ThemePreference = "dark" | "light" | "system";
export type TextScale = "small" | "medium" | "large";
export type UiTheme = "default" | "retro" | "outback";

export const THEME_KEY = "taxtrack_theme";
export const TEXT_SCALE_KEY = "taxtrack_text_scale";
export const UI_THEME_KEY = "taxtrack_ui_theme";

export const TEXT_SCALE_PX: Record<TextScale, string> = {
  small: "14px",
  medium: "16px",
  large: "18px",
};

export function parseTheme(value: string | null): ThemePreference {
  if (value === "light" || value === "dark" || value === "system") return value;
  return "system";
}

export function parseTextScale(value: string | null): TextScale {
  if (value === "small" || value === "large") return value;
  return "medium";
}

export function parseUiTheme(value: string | null): UiTheme {
  if (value === "retro" || value === "outback") return value;
  return "default";
}

/** Retro and Outback stay dark. Default can be Dark, Light, or System. */
export function lookStaysDark(uiTheme: UiTheme): boolean {
  return uiTheme === "retro" || uiTheme === "outback";
}

export function prefersDark(theme: ThemePreference, uiTheme: UiTheme = "default"): boolean {
  if (lookStaysDark(uiTheme)) return true;
  if (theme === "dark") return true;
  if (theme === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}
