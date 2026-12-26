"use client";

import { useEffect, useRef, useState } from "react";
import type { UiTheme } from "@/lib/display";
import { MARKETING_SCREENS } from "@/lib/marketingSample";

const LOOKS: { theme: UiTheme; label: string }[] = [
  { theme: "default", label: "Default" },
  { theme: "retro", label: "80's Retro" },
  { theme: "outback", label: "Outback" },
];

function Frame({ screen, theme, device }: { screen: string; theme: UiTheme; device: "phone" | "desktop" }) {
  const phone = device === "phone";
  const width = phone ? 390 : 1280;
  const height = phone ? (screen === "car" ? 1280 : 760) : screen === "car" ? 1160 : 860;
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(phone ? 1 : 0.45);
  const label = LOOKS.find((item) => item.theme === theme)?.label ?? "Default";

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const update = () => setScale(node.clientWidth / width);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [width]);

  return (
    <figure className={phone ? "mx-auto w-[390px] max-w-full" : "w-full"}>
      <div
        ref={box}
        className="relative overflow-hidden rounded-2xl border border-line bg-ink shadow-sm"
        style={{ height: height * scale }}
      >
        <iframe
          title={`${screen} in the ${label} look, ${device}`}
          src={`/preview?screen=${screen}&theme=${theme}`}
          loading="lazy"
          className="pointer-events-none absolute left-0 top-0 origin-top-left bg-ink"
          style={{ width, height, transform: `scale(${scale})` }}
        />
      </div>
    </figure>
  );
}

export function MarketingScreens({
  theme,
  device,
  onTheme,
  onDevice,
}: {
  theme: UiTheme;
  device: "phone" | "desktop";
  onTheme: (theme: UiTheme) => void;
  onDevice: (device: "phone" | "desktop") => void;
}) {
  return (
    <section id="screens" className="scroll-mt-20 border-b border-line py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-black sm:text-3xl">The real screens</h2>
          <p className="mt-3 text-sm text-fog">Pick a look, then Desktop or Phone.</p>
        </div>
        <div className="sticky top-16 z-40 -mx-4 mt-6 border-b border-line/80 bg-ink/95 px-4 py-3 backdrop-blur-md sm:top-[4.5rem]">
          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Look">
              {LOOKS.map((look) => (
                <button
                  key={look.theme}
                  type="button"
                  aria-pressed={theme === look.theme}
                  onClick={() => onTheme(look.theme)}
                  className={theme === look.theme ? "rounded-lg border border-mint/60 bg-mint/10 px-3 py-2 text-sm font-semibold text-mint" : "rounded-lg border border-line px-3 py-2 text-sm font-semibold text-fog"}
                >
                  {look.label}
                </button>
              ))}
            </div>
            <div className="flex justify-center gap-2" role="group" aria-label="Picture size">
              {(
                [
                  ["desktop", "Desktop"],
                  ["phone", "Phone"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={device === value}
                  onClick={() => onDevice(value)}
                  className={device === value ? "rounded-lg border border-mint/60 bg-mint/10 px-3 py-2 text-sm font-semibold text-mint" : "rounded-lg border border-line px-3 py-2 text-sm font-semibold text-fog"}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-10 space-y-14">
          {MARKETING_SCREENS.map((screen) => (
            <section key={screen.id} aria-labelledby={`screen-${screen.id}`}>
              <h3 id={`screen-${screen.id}`} className="text-lg font-semibold tracking-tight">
                {screen.title}
              </h3>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-fog">{screen.detail}</p>
              <div className="mt-4">
                <Frame key={`${screen.id}-${theme}-${device}`} screen={screen.id} theme={theme} device={device} />
              </div>
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
