"use client";

import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import {
  accountError,
  changePassword,
  finishPasswordReset,
  sendPasswordReset,
  signInAccount,
  signOutAccount,
  saveAccountName,
  signUpAccount,
  unlockAccount,
} from "@/lib/account";
import { accountNameFromMetadata } from "@/lib/accountName";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { clearPasswordRecovery, getVaultKey, passwordRecoveryPending, subscribeVault } from "@/lib/vaultSession";
import { buttonClass, Field, Modal, PasswordBox, TextBox } from "@/components/ui";

type Mode = "signin" | "signup" | "forgot";

export function AccountModal({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmNext, setConfirmNext] = useState("");
  const [accountName, setAccountName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");

  useEffect(() => {
    setUnlocked(getVaultKey() !== null);
    setResetting(passwordRecoveryPending());
    return subscribeVault(() => {
      setUnlocked(getVaultKey() !== null);
      setResetting(passwordRecoveryPending());
    });
  }, []);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSessionEmail(data.session?.user.email ?? null);
      setAccountName(accountNameFromMetadata(data.session?.user.user_metadata));
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionEmail(session?.user.email ?? null);
      setAccountName(accountNameFromMetadata(session?.user.user_metadata));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit() {
    setError(null);
    setNotice(null);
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
          setNotice("Check your email and confirm the account, then sign in. DeductaRoo shows the recovery key on that first sign-in.");
          setMode("signin");
          return;
        }
        setRecoveryKey(result.recoveryKey);
        setPassword("");
        return;
      }
      const shown = await signInAccount(email, password);
      setPassword("");
      if (shown) setRecoveryKey(shown);
    } catch (caught) {
      setError(accountError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function unlock() {
    setError(null);
    if (!supabase || password.length < 8) {
      setError("Enter the password for this account.");
      return;
    }
    setBusy(true);
    try {
      const shown = await unlockAccount(sessionEmail ?? email, password);
      setPassword("");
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
      setNotice("Password updated. This device is unlocked.");
    } catch (caught) {
      setError(accountError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function savePassword() {
    setError(null);
    setNotice(null);
    if (nextPassword.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (nextPassword !== confirmNext) {
      setError("Those passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await changePassword(currentPassword, nextPassword);
      setCurrentPassword("");
      setNextPassword("");
      setConfirmNext("");
      setChanging(false);
      setNotice("Password saved. Use it the next time you sign in.");
    } catch (caught) {
      setError(accountError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function saveName() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const saved = await saveAccountName(nameDraft);
      setAccountName(saved);
      setEditingName(false);
      setNotice("Name saved.");
    } catch (caught) {
      setError(accountError(caught));
    } finally {
      setBusy(false);
    }
  }

  if (!supabaseConfigured) {
    return (
      <Modal title="Account" onClose={onClose}>
        <p className="text-sm leading-6 text-fog">Sync is not set up on this copy of DeductaRoo.</p>
      </Modal>
    );
  }

  if (recoveryKey) {
    return (
      <Modal title="Save your recovery key" onClose={savedKey ? onClose : () => undefined}>
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 text-gold" size={18} aria-hidden />
          <p className="text-sm leading-6 text-fog">
            This key is shown once. DeductaRoo does not keep a readable copy. You need it if you reset the password. Store it somewhere you can still open.
          </p>
        </div>
        <p className="mt-4 break-all rounded-xl border border-line bg-ink px-3 py-3 font-mono text-sm">{recoveryKey}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className={buttonClass.ghost}
            onClick={() => void navigator.clipboard.writeText(recoveryKey)}
          >
            Copy
          </button>
        </div>
        <label className="mt-4 flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-4 accent-[var(--mint)]" checked={savedKey} onChange={(event) => setSavedKey(event.target.checked)} />
          <span>I have saved this recovery key.</span>
        </label>
        <button type="button" className={`${buttonClass.primary} mt-4`} disabled={!savedKey} onClick={onClose}>
          Continue
        </button>
      </Modal>
    );
  }

  if (resetting) {
    return (
      <Modal title="New password" onClose={onClose}>
        <p className="text-sm leading-6 text-fog">The reset link signed you in. Enter a new password and the recovery key from when the account was created.</p>
        <div className="mt-4 grid gap-3">
          <Field label="New password">
            <PasswordBox autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="Confirm password">
            <PasswordBox autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </Field>
          <Field label="Recovery key">
            <TextBox autoComplete="off" value={recoveryInput} onChange={(event) => setRecoveryInput(event.target.value)} />
          </Field>
        </div>
        {error ? <p className="mt-3 text-sm text-rose">{error}</p> : null}
        {notice ? <p className="mt-3 text-sm text-fog">{notice}</p> : null}
        <button type="button" className={`${buttonClass.primary} mt-4`} disabled={busy} onClick={() => void resetPassword()}>
          {busy ? "Saving" : "Save password"}
        </button>
      </Modal>
    );
  }

  if (sessionEmail && !unlocked) {
    return (
      <Modal title="Unlock" onClose={onClose}>
        <p className="text-sm leading-6 text-fog">Signed in as {sessionEmail}. Enter the password to decrypt records on this device. The password is not stored.</p>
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
            {busy ? "Unlocking" : "Unlock"}
          </button>
        </form>
        <button type="button" className={`${buttonClass.ghost} mt-3`} onClick={() => void signOutAccount()}>
          Sign out
        </button>
      </Modal>
    );
  }

  if (sessionEmail && unlocked) {
    return (
      <Modal title="Account" onClose={onClose}>
        <p className="text-sm leading-6 text-fog">
          Signed in as {sessionEmail}. Changes are encrypted on this device and stored with this account. Signing in on another device opens the same records.
        </p>
        {editingName ? (
          <form
            className="mt-4 grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void saveName();
            }}
          >
            <Field label="Name">
              <TextBox autoComplete="name" value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} />
            </Field>
            <button type="submit" className={buttonClass.primary} disabled={busy}>
              {busy ? "Saving" : "Save name"}
            </button>
            <button
              type="button"
              className={buttonClass.ghost}
              onClick={() => {
                setEditingName(false);
                setError(null);
              }}
            >
              Cancel
            </button>
          </form>
        ) : (
          <div className="mt-4">
            <p className="text-sm text-fog">{accountName ? `Name: ${accountName}` : "No name saved yet."}</p>
            <button
              type="button"
              className={`${buttonClass.ghost} mt-3`}
              onClick={() => {
                setNameDraft(accountName);
                setEditingName(true);
                setChanging(false);
                setError(null);
                setNotice(null);
              }}
            >
              {accountName ? "Change name" : "Add name"}
            </button>
          </div>
        )}
        {editingName ? null : changing ? (
          <form
            className="mt-4 grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void savePassword();
            }}
          >
            <Field label="Current password">
              <PasswordBox autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
            </Field>
            <Field label="New password">
              <PasswordBox autoComplete="new-password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} />
            </Field>
            <Field label="Confirm new password">
              <PasswordBox autoComplete="new-password" value={confirmNext} onChange={(event) => setConfirmNext(event.target.value)} />
            </Field>
            <p className="text-xs leading-5 text-fog">The recovery key does not change. Forgot password still asks for it.</p>
            <button type="submit" className={buttonClass.primary} disabled={busy}>
              {busy ? "Saving" : "Save password"}
            </button>
            <button
              type="button"
              className={buttonClass.ghost}
              onClick={() => {
                setChanging(false);
                setError(null);
              }}
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            className={`${buttonClass.ghost} mt-4`}
            onClick={() => {
              setChanging(true);
              setEditingName(false);
              setError(null);
              setNotice(null);
            }}
          >
            Change password
          </button>
        )}
        {error ? <p className="mt-3 text-sm text-rose">{error}</p> : null}
        {notice ? <p className="mt-3 text-sm text-fog">{notice}</p> : null}
        <button type="button" className={`${buttonClass.ghost} mt-4`} onClick={() => void signOutAccount().then(onClose)}>
          Sign out
        </button>
      </Modal>
    );
  }

  return (
    <Modal title="Account" onClose={onClose}>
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
              setError(null);
              setNotice(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm leading-6 text-fog">
        An account is required. DeductaRoo encrypts your records on this device before storing them. Signing in on another device opens the same records.
      </p>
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
            <PasswordBox
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
        )}
        {mode === "signup" ? (
          <Field label="Confirm password">
            <PasswordBox autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </Field>
        ) : null}
        {error ? <p className="text-sm text-rose">{error}</p> : null}
        {notice ? <p className="text-sm text-fog">{notice}</p> : null}
        <button type="submit" className={buttonClass.primary} disabled={busy}>
          {busy ? "Working" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset email" : "Sign in"}
        </button>
      </form>
      {mode === "forgot" ? (
        <button type="button" className="mt-3 text-sm font-semibold text-mint" onClick={() => setMode("signin")}>
          Back to sign in
        </button>
      ) : (
        <button type="button" className="mt-3 text-sm font-semibold text-mint" onClick={() => { setMode("forgot"); setError(null); setNotice(null); }}>
          Forgot password
        </button>
      )}
    </Modal>
  );
}
