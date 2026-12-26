"use client";

import { useEffect } from "react";
import { lookStaysDark, prefersDark, TEXT_SCALE_PX, type TextScale, type ThemePreference, type UiTheme } from "@/lib/display";

export function DisplayApplier({
  theme,
  textScale,
  uiTheme,
}: {
  theme: ThemePreference;
  textScale: TextScale;
  uiTheme: UiTheme;
}) {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = prefersDark(theme, uiTheme);
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
      document.documentElement.style.fontSize = TEXT_SCALE_PX[textScale];
      if (lookStaysDark(uiTheme)) document.documentElement.setAttribute("data-theme", uiTheme);
      else document.documentElement.removeAttribute("data-theme");
      const themeColor = uiTheme === "retro" ? "#090718" : uiTheme === "outback" ? "#120e0b" : dark ? "#070c18" : "#f8fafc";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme, textScale, uiTheme]);
  return null;
}
