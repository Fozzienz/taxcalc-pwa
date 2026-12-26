"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { DISCLAIMER } from "@/lib/ato-rules";
import {
  accountError,
  finishPasswordReset,
  isUnconfirmedEmail,
  resendConfirmation,
  sendPasswordReset,
  signInAccount,
  signOutAccount,
  signUpAccount,
  unlockAccount,
  vaultIsMissing,
} from "@/lib/account";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { clearPasswordRecovery, getVaultKey, passwordRecoveryPending, recoveryHoldActive, setRecoveryHold, subscribeVault } from "@/lib/vaultSession";
import { LegalLinks } from "@/components/LegalLinks";
import { buttonClass, Field, Panel, PasswordBox, TextBox } from "@/components/ui";

type Mode = "signin" | "signup" | "forgot";

/** What an email link left in the address when it could not sign this browser in. */
function readFailedLink(): { error?: string; notice?: string } | null {
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const code = url.searchParams.get("error_code") ?? hash.get("error_code");
  const failed = url.searchParams.has("error") || hash.has("error");
  if (!failed && !url.searchParams.has("code")) return null;
  window.history.replaceState(window.history.state, "", url.pathname);
  if (code === "otp_expired") return { error: "That email link has expired or was already used. If your account is confirmed, sign in. If not, sign in to be offered a new link." };
  if (failed) return { error: "That email link did not work. Sign in, or ask for a new link." };
  return { notice: "That link was opened in a different browser from the one that asked for it. If you were confirming your email, sign in now. If you were resetting your password, ask for a new link here." };
}

export function AuthScreen({ startMode = "signin" }: { startMode?: Mode }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(startMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canResend, setCanResend] = useState(false);
  const [firstOpen, setFirstOpen] = useState(false);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);

  useEffect(() => {
    const sync = () => {
      setUnlocked(getVaultKey() !== null);
      setResetting(passwordRecoveryPending());
    };
    sync();
    return subscribeVault(sync);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSessionEmail(data.session?.user.email ?? null);
      if (data.session) return;
      const failed = readFailedLink();
      if (failed?.error) setError(failed.error);
      if (failed?.notice) setNotice(failed.notice);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSessionEmail(session?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!unlocked || recoveryKey) return;
    const path = window.location.pathname;
    if (path === "/login" || path === "/signup") router.replace("/app");
  }, [unlocked, recoveryKey, router]);

  useEffect(() => {
    if (!sessionEmail || unlocked) return;
    let cancel = false;
    vaultIsMissing()
      .then((missing) => {
        if (!cancel) setFirstOpen(missing);
      })
      .catch(() => {
        // Unlock checks again and shows its own message.
      });
    return () => {
      cancel = true;
    };
  }, [sessionEmail, unlocked]);

  async function resend() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await resendConfirmation(email);
      setNotice(`A new confirmation email is on its way to ${email.trim()}. Check the junk folder too.`);
    } catch (caught) {
      setError(accountError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function copyRecoveryKey(key: string) {
    try {
      await navigator.clipboard.writeText(key);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }

  async function submit() {
    setError(null);
    setNotice(null);
    setCanResend(false);
    if (!email.trim()) {
      setError("Enter your email.");
      return;
    }
    if (mode !== "forgot" && password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (mode === "signup" && password !== confirm) {
      setError("Those passwords do not match.");
      return;
    }
    if (mode === "signup" && !acceptedTerms) {
      setError("Agree to the Terms and the Privacy Policy to create an account.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        await sendPasswordReset(email);
        setNotice("Check your email for the reset link. It opens DeductaRoo so you can set a new password with your recovery key.");
        return;
      }
      if (mode === "signup") {
        const result = await signUpAccount(email, password);
        if (result.confirmEmail) {
          setNotice(`Open the link we sent to ${email.trim()}, then enter your password here. DeductaRoo shows the recovery key once, on that first sign-in.`);
          setCanResend(true);
          setMode("signin");
          return;
        }
        setRecoveryKey(result.recoveryKey);
        setPassword("");
        return;
      }
      const shown = await signInAccount(email, password);
      setPassword("");
      setConfirm("");
      if (shown) setRecoveryKey(shown);
    } catch (caught) {
      setError(accountError(caught));
      if (isUnconfirmedEmail(caught)) setCanResend(true);
    } finally {
      setBusy(false);
    }
  }

  async function unlock() {
    setError(null);
    if (!sessionEmail || password.length < 8) {
      setError("Enter the password for this account.");
      return;
    }
    setBusy(true);
    try {
      const shown = await unlockAccount(sessionEmail, password);
      setPassword("");
      setConfirm("");
      if (shown) setRecoveryKey(shown);
    } catch (caught) {
      setError(accountError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    setError(null);
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Those passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await finishPasswordReset(password, recoveryInput);
      clearPasswordRecovery();
      setPassword("");
      setConfirm("");
      setRecoveryInput("");
      setNotice("Password updated. DeductaRoo will open.");
    } catch (caught) {
      setError(accountError(caught));
    } finally {
      setBusy(false);
    }
  }

  let body = (
    <>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Account">
        {(
          [
            ["signin", "Sign in"],
            ["signup", "Create account"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            className={mode === value ? "rounded-lg border border-mint/60 bg-mint/10 px-2 py-2 text-sm font-semibold text-mint" : "rounded-lg border border-line px-2 py-2 text-sm font-semibold text-fog"}
            onClick={() => {
              setMode(value);
              setAcceptedTerms(false);
              setCanResend(false);
              setError(null);
              setNotice(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm leading-6 text-fog">An account is required. Records are encrypted on this device before they are stored. Signing in on another device opens the same records.</p>
      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Field label="Email">
          <TextBox type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        {mode === "forgot" ? null : (
          <Field label="Password">
            <PasswordBox autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
        )}
        {mode === "signup" ? (
          <Field label="Confirm password">
            <PasswordBox autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </Field>
        ) : null}
        {mode === "signup" ? (
          <p className="rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-xs leading-5 text-paper">
            A new sign-in password does not unlock records that are already encrypted. If you lose the password and the recovery key, DeductaRoo cannot recover them.
          </p>
        ) : null}
        {mode === "signup" ? (
          <div className="flex items-start gap-3 text-sm leading-6 text-fog">
            <input
              id="accept-terms"
              type="checkbox"
              className="mt-1 size-4 accent-[var(--mint)]"
              checked={acceptedTerms}
              onChange={(event) => setAcceptedTerms(event.target.checked)}
            />
            <label htmlFor="accept-terms">
              I agree to the{" "}
              <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-mint hover:underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-mint hover:underline">
                Privacy Policy
              </Link>
              .
            </label>
          </div>
        ) : null}
        {error ? <p role="alert" className="text-sm text-rose">{error}</p> : null}
        {notice ? <p role="status" className="text-sm text-fog">{notice}</p> : null}
        {canResend && mode === "signin" ? (
          <button type="button" className="focus-ring justify-self-start text-sm font-semibold text-mint" disabled={busy} onClick={() => void resend()}>
            Send the confirmation email again
          </button>
        ) : null}
        <button type="submit" className={buttonClass.primary} disabled={busy || (mode === "signup" && !acceptedTerms)}>
          {busy ? "Working" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset email" : "Sign in"}
        </button>
      </form>
      {mode === "forgot" ? (
        <button type="button" className="mt-3 text-sm font-semibold text-mint" onClick={() => setMode("signin")}>
          Back to sign in
        </button>
      ) : (
        <button
          type="button"
          className="mt-3 text-sm font-semibold text-mint"
          onClick={() => {
            setMode("forgot");
            setError(null);
            setNotice(null);
          }}
        >
          Forgot password
        </button>
      )}
    </>
  );

  if (!supabaseConfigured) {
    body = <p className="text-sm leading-6 text-fog">Sign-in is not set up on this copy of DeductaRoo.</p>;
  } else if (recoveryKey || (recoveryHoldActive() && !recoveryKey)) {
    body = recoveryKey ? (
      <>
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 text-gold" size={18} aria-hidden />
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Save your recovery key</h1>
            <p className="mt-1 text-sm leading-6 text-fog">This key is shown once. Store it somewhere you can still open. A password reset cannot unlock existing records without it.</p>
          </div>
        </div>
        <p className="mt-4 break-all rounded-xl border border-line bg-ink px-3 py-3 font-mono text-sm">{recoveryKey}</p>
        <p className="mt-3 rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-xs leading-5 text-paper">
          If you lose this key and the password, the encrypted records cannot be opened. DeductaRoo cannot reset them or read them.
        </p>
        <button type="button" className={`${buttonClass.ghost} mt-3`} onClick={() => void copyRecoveryKey(recoveryKey)}>
          {copied === "yes" ? "Copied" : "Copy"}
        </button>
        {copied === "no" ? <p role="alert" className="mt-2 text-sm text-rose">This browser did not allow the copy. Select the key and copy it yourself.</p> : null}
        <label className="mt-4 flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-4 accent-[var(--mint)]" checked={savedKey} onChange={(event) => setSavedKey(event.target.checked)} />
          <span>I have saved this recovery key.</span>
        </label>
        <button
          type="button"
          className={`${buttonClass.primary} mt-4`}
          disabled={!savedKey}
          onClick={() => {
            setRecoveryHold(false);
            setRecoveryKey(null);
          }}
        >
          Continue
        </button>
      </>
    ) : (
      <p className="text-sm text-fog">Preparing your recovery key.</p>
    );
  } else if (resetting) {
    body = (
      <>
        <h1 className="text-lg font-semibold tracking-tight">New password</h1>
        <p className="mt-1 text-sm leading-6 text-fog">The reset link signed you in. It does not open existing records by itself. Enter a new password and the recovery key from when the account was created.</p>
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void resetPassword();
          }}
        >
          <Field label="New password">
            <PasswordBox autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="Confirm password">
            <PasswordBox autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </Field>
          <Field label="Recovery key">
            <TextBox autoComplete="off" value={recoveryInput} onChange={(event) => setRecoveryInput(event.target.value)} />
          </Field>
          {error ? <p className="text-sm text-rose">{error}</p> : null}
          {notice ? <p className="text-sm text-fog">{notice}</p> : null}
          <button type="submit" className={buttonClass.primary} disabled={busy}>
            {busy ? "Saving" : "Save password"}
          </button>
        </form>
      </>
    );
  } else if (sessionEmail && !unlocked) {
    body = (
      <>
        <h1 className="text-lg font-semibold tracking-tight">{firstOpen ? "Email confirmed" : "Unlock"}</h1>
        <p className="mt-1 text-sm leading-6 text-fog">
          {firstOpen
            ? `Signed in as ${sessionEmail}. Enter the password you just chose. DeductaRoo then sets up your encrypted records and shows the recovery key once.`
            : `Signed in as ${sessionEmail}. Enter the password to open DeductaRoo on this device.`}
        </p>
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void unlock();
          }}
        >
          <Field label="Password">
            <PasswordBox autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          {error ? <p className="text-sm text-rose">{error}</p> : null}
          <button type="submit" className={buttonClass.primary} disabled={busy}>
            {busy ? "Opening" : firstOpen ? "Continue" : "Unlock"}
          </button>
        </form>
        <button type="button" className={`${buttonClass.ghost} mt-3`} onClick={() => void signOutAccount()}>
          Sign out
        </button>
      </>
    );
  }

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/default/logo.svg" alt="DeductaRoo" width={220} height={173} className="theme-logo-default h-28 w-auto" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/retro/logo.svg" alt="DeductaRoo" width={220} height={164} className="theme-logo-retro h-28 w-auto" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/outback/logo.svg" alt="DeductaRoo" width={220} height={164} className="theme-logo-outback h-28 w-auto" />
      <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-fog">Australian Tax Deduction Log</p>
      <div className="mt-6 w-full max-w-md">
        <Panel>{body}</Panel>
      </div>
      <div className="mt-6 w-full max-w-md text-center">
        <p className="text-xs leading-5 text-fog">{DISCLAIMER}</p>
        <LegalLinks className="mt-3 justify-center" />
      </div>
    </div>
  );
}
