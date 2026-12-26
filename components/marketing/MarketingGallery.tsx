"use client";

import { useState } from "react";
import type { UiTheme } from "@/lib/display";
import { MarketingBadges } from "@/components/marketing/MarketingBadges";
import { MarketingLooks } from "@/components/marketing/MarketingLooks";
import { MarketingScreens } from "@/components/marketing/MarketingScreens";

export function MarketingGallery() {
  const [device, setDevice] = useState<"phone" | "desktop">("desktop");
  const [theme, setTheme] = useState<UiTheme>("default");

  return (
    <>
      <MarketingScreens theme={theme} device={device} onTheme={setTheme} onDevice={setDevice} />
      <MarketingLooks />
      <MarketingBadges theme={theme} />
    </>
  );
}
