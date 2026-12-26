import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

export function MarketingFooter() {
  return (
    <footer className="border-t border-line bg-panel/50">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <BrandLogo />
            <p className="mt-3 max-w-xs text-sm text-fog">Australian Tax Deduction Log. Independent of the ATO. Records stay encrypted on this device.</p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-fog">Product</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link href="/#screens" className="text-fog hover:text-mint">
                    Screens
                  </Link>
                </li>
                <li>
                  <Link href="/#why" className="text-fog hover:text-mint">
                    Why DeductaRoo
                  </Link>
                </li>
                <li>
                  <Link href="/app" className="text-fog hover:text-mint">
                    Open app
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-fog">Trust</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link href="/#security" className="text-fog hover:text-mint">
                    Security
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="text-fog hover:text-mint">
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="text-fog hover:text-mint">
                    Terms
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-fog">Support</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link href="/faq" className="text-fog hover:text-mint">
                    Help
                  </Link>
                </li>
                <li>
                  <Link href="/changelog" className="text-fog hover:text-mint">
                    Changelog
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <p className="mt-10 border-t border-line pt-6 text-center text-[11px] text-fog">
          DeductaRoo keeps your records. It is not a registered tax agent, it does not give tax advice, and it does not lodge a return.
        </p>
      </div>
    </footer>
  );
}
