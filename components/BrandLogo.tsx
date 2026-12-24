import { headerLogo } from "@/lib/themeAssets";

/** Header lockup. Default uses the mark on a phone and the horizontal logo on a wider screen. Retro uses the Synthwave logo. */
export function BrandLogo({ className = "h-11 w-auto sm:h-12" }: { className?: string }) {
  return (
    <span className="inline-flex items-center">
      <span className="brand-logo-default inline-flex items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={headerLogo("default", true)} alt="" width={512} height={339} className="h-8 w-auto sm:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={headerLogo("default", false)} alt="DeductaRoo" width={768} height={151} className={`hidden sm:block ${className}`} />
      </span>
      <span className="brand-logo-retro inline-flex items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={headerLogo("retro", false)} alt="DeductaRoo" width={768} height={343} className="h-8 w-auto sm:h-12" />
      </span>
      <span className="sr-only sm:hidden">DeductaRoo</span>
    </span>
  );
}
