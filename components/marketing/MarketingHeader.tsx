"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { supabase } from "@/lib/supabase/client";
import { getVaultKey, subscribeVault } from "@/lib/vaultSession";

const LINKS = [
  { href: "/faq", label: "Help" },
  { href: "/changelog", label: "Changelog" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
] as const;

export function MarketingHeader() {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const sync = () => setSignedIn(getVaultKey() !== null);
    sync();
    const stop = subscribeVault(sync);
    if (!supabase) return stop;
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) setSignedIn(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session) || getVaultKey() !== null));
    return () => {
      stop();
      data.subscription.unsubscribe();
    };
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-ink/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:h-[4.5rem]">
        <Link href="/" className="min-w-0 shrink rounded-lg">
          <BrandLogo />
        </Link>
        <nav className="hidden min-w-0 flex-1 items-center justify-center gap-6 md:flex" aria-label="Site">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-sm font-medium text-fog transition hover:text-paper">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto hidden shrink-0 items-center gap-2 md:flex">
          {signedIn ? (
            <Link href="/app" className="rounded-lg bg-mint px-4 py-2 text-sm font-bold text-ink">
              Open app
            </Link>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-4 py-2 text-sm font-semibold text-fog transition hover:text-paper">
                Sign in
              </Link>
              <Link href="/signup" className="rounded-lg bg-mint px-4 py-2 text-sm font-bold text-ink">
                Get started
              </Link>
            </>
          )}
        </div>
        <button type="button" className="ml-auto rounded-lg p-2 text-fog md:hidden" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((value) => !value)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open ? (
        <div className="border-t border-line bg-panel px-4 py-4 md:hidden">
          <div className="space-y-1">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-fog">
                {link.label}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
            {signedIn ? (
              <Link href="/app" onClick={() => setOpen(false)} className="rounded-lg bg-mint px-4 py-2 text-center text-sm font-bold text-ink">
                Open app
              </Link>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className="rounded-lg border border-line px-4 py-2 text-center text-sm font-semibold">
                  Sign in
                </Link>
                <Link href="/signup" onClick={() => setOpen(false)} className="rounded-lg bg-mint px-4 py-2 text-center text-sm font-bold text-ink">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
