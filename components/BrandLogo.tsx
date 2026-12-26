import { getThemeAsset, headerLogo } from "@/lib/themeAssets";

/* The logo takes the space the header controls leave, up to its full size, so the header stays on one line. */
const WIDE = "hidden h-10 w-full max-w-[185px] object-contain object-left min-[360px]:block sm:h-12 sm:max-w-[235px]";
const COMPACT = "h-9 w-9 object-contain min-[360px]:hidden";

/** Header logo. CSS picks the look before first paint, so each one is rendered and the others stay hidden. */
export function BrandLogo() {
  return (
    <span className="block">
      <span className="brand-logo-default">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={headerLogo("default", true)} alt="DeductaRoo" width={512} height={339} className={COMPACT} />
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
        <img src={headerLogo("retro", true)} alt="DeductaRoo" width={180} height={180} className={COMPACT} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={headerLogo("retro", false)} alt="DeductaRoo" width={718} height={144} className={WIDE} />
      </span>
    </span>
  );
}
