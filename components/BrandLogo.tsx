import { getThemeAsset, headerLogo } from "@/lib/themeAssets";

/* The wordmark stays on, and shrinks into the space the header controls leave. */
const WIDE = "h-9 w-auto max-w-full object-contain object-left sm:h-12 sm:max-w-[235px]";

/** Header logo. CSS picks the look before first paint, so each one is rendered and the others stay hidden. */
export function BrandLogo() {
  return (
    <span className="block min-w-0">
      <span className="brand-logo-default">
        <span className="brand-logo-dark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={headerLogo("default", false)} alt="DeductaRoo" width={763} height={132} className={WIDE} />
        </span>
        <span className="brand-logo-light">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getThemeAsset("default", "logo-horizontal-light.svg")} alt="DeductaRoo" width={763} height={132} className={WIDE} />
        </span>
      </span>
      <span className="brand-logo-retro">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={headerLogo("retro", false)} alt="DeductaRoo" width={718} height={144} className={WIDE} />
      </span>
      <span className="brand-logo-outback">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={headerLogo("outback", false)} alt="DeductaRoo" width={718} height={144} className={WIDE} />
      </span>
    </span>
  );
}
