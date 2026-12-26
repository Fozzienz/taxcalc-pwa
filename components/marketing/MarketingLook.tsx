"use client";

import { useEffect } from "react";
import { parseTheme, prefersDark, THEME_KEY } from "@/lib/display";

/** Marketing stays on the Default look. Retro waits until the app opens. */
export function MarketingLook() {
  useEffect(() => {
    const theme = parseTheme(localStorage.getItem(THEME_KEY));
    const dark = prefersDark(theme, "default");
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document.documentElement.removeAttribute("data-theme");
  }, []);
  return null;
}
