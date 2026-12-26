import Link from "next/link";
import { ArrowRight, Car, Clock, Lock, Receipt, Shield } from "lucide-react";
import { DISCLAIMER } from "@/lib/ato-rules";
import { MarketingGallery } from "@/components/marketing/MarketingGallery";

const WHY_CARDS = [
  {
    icon: Clock,
    problem: "Working from home hours",
    fix: "Keep accurate records of the hours you worked from home, using the per-hour rate or actual costs.",
    links: null,
  },
  {
    icon: Receipt,
    problem: "Need figures for myTax?",
    fix: "The summary has the figures to type into myTax. You can also download a PDF or Excel workbook for your tax agent.",
    links: null,
  },
  {
    icon: Car,
    problem: "Car trips",
    fix: "Keep records for cents per kilometre or a full logbook. You choose the method for the income year.",
    links: null,
  },
  {
    icon: Lock,
    problem: "Don't want your records sitting in plain text on a server?",
    fix: "Records are encrypted on your device before they are stored. The server cannot read them.",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/faq#records", label: "How records are stored" },
    ],
  },
] as const;

export function MarketingHome() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          aria-hidden
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 50% -20%, color-mix(in srgb, var(--mint) 22%, transparent), transparent), radial-gradient(ellipse 50% 40% at 80% 50%, color-mix(in srgb, var(--sky) 12%, transparent), transparent)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.2em] text-mint">Australian Tax Deduction Log · Independent of the ATO</p>
            <h1 className="text-3xl font-black tracking-tight sm:text-5xl">Keep the records. Enter the figures yourself.</h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-fog sm:text-lg">
              Log working-from-home hours, receipts, car kilometres, and assets for one income year. DeductaRoo is a private organiser. It is not tax advice, and it does not lodge a return.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/signup" className="inline-flex w-full min-w-[11rem] items-center justify-center gap-2 rounded-xl bg-mint px-6 py-3 text-sm font-bold text-ink sm:w-auto">
                Get started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/login" className="inline-flex w-full min-w-[11rem] items-center justify-center rounded-xl border border-line px-6 py-3 text-sm font-semibold sm:w-auto">
                Sign in
              </Link>
            </div>
            <p className="mt-4">
              <Link href="/#screens" className="text-sm font-semibold text-mint hover:underline">
                See the screens
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section id="security" className="scroll-mt-20 border-y border-mint/30 bg-mint/5 py-10 sm:py-12">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <Shield className="mx-auto h-8 w-8 text-mint" />
          <h2 className="mt-3 text-xl font-black sm:text-2xl">Encrypted on this device</h2>
          <p className="mt-3 text-sm leading-relaxed text-fog">
            DeductaRoo encrypts the records before they are stored. The server keeps unreadable text. A zip download is a readable copy, and it is not encrypted.
          </p>
          <ul className="mx-auto mt-5 inline-block space-y-2 text-left text-sm text-fog">
            <li>Records stay unreadable without the password or the recovery key.</li>
            <li>Signing in on another device opens the same records.</li>
            <li>Delete account removes the sign-in and the stored records.</li>
          </ul>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-6">
            <Link href="/privacy" className="inline-flex items-center gap-1 text-sm font-semibold text-mint hover:underline">
              Privacy
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/faq#records" className="inline-flex items-center gap-1 text-sm font-semibold text-mint hover:underline">
              How records are stored
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <MarketingGallery />

      <section id="why" className="scroll-mt-20 py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-black sm:text-3xl">Why keep the year in DeductaRoo</h2>
            <p className="mt-3 text-sm text-fog">
              The rules the app applies are in{" "}
              <Link href="/faq" className="font-semibold text-mint hover:underline">
                Help
              </Link>
              .
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {WHY_CARDS.map(({ icon: Icon, problem, fix, links }) => (
              <div key={problem} className="rounded-xl border border-line bg-panel/50 p-5">
                <Icon className="h-5 w-5 text-mint" />
                <p className="mt-3 text-sm font-bold">{problem}</p>
                <p className="mt-2 text-sm leading-relaxed text-fog">{fix}</p>
                {links ? (
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                    {links.map((link) => (
                      <Link key={link.href} href={link.href} className="inline-flex items-center gap-1 text-xs font-semibold text-mint hover:underline">
                        {link.label}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ))}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 text-center">
          <h2 className="text-2xl font-black sm:text-3xl">Start this income year</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-fog">Create an account. Tick the Terms and the Privacy Policy, then keep the records on this device.</p>
          <Link href="/signup" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-mint px-8 py-3.5 text-sm font-bold text-ink">
            Get started
            <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="mx-auto mt-6 max-w-2xl text-xs leading-5 text-fog">{DISCLAIMER}</p>
        </div>
      </section>
    </>
  );
}
