"use client";

import { useEffect } from "react";

/** Confirmation and reset links still land on the site address. Send them to the screen that can finish the job. */
export function MarketingAuthCatcher() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    const failed = url.searchParams.has("error") || hash.has("error") || url.searchParams.has("error_code") || hash.has("error_code");
    const arriving = url.searchParams.has("code") || hash.has("access_token") || hash.get("type") === "recovery" || hash.get("type") === "signup";
    if (failed && url.pathname !== "/login") {
      window.location.replace(`/login${url.search}${url.hash}`);
      return;
    }
    if (arriving && url.pathname !== "/app") window.location.replace(`/app${url.search}${url.hash}`);
  }, []);
  return null;
}
