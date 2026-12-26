"use client";

import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { accountError, changePassword, saveAccountName } from "@/lib/account";
import { accountNameFromMetadata } from "@/lib/accountName";
import { supabase } from "@/lib/supabase/client";
import { buttonClass, Field, PasswordBox, TextBox } from "@/components/ui";

export function AccountProfilePanel() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? "");
      setName(accountNameFromMetadata(data.user?.user_metadata));
    });
  }, []);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await saveAccountName(name);
      setName(saved);
      setNotice("Name saved.");
    } catch (cause) {
      setError(accountError(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-3 rounded-lg border border-line bg-ink/40 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <p className="text-xs font-bold uppercase tracking-wider text-fog">Profile</p>
      <Field label="Email" hint="The sign-in email cannot be changed here.">
        <TextBox type="email" value={email} readOnly autoComplete="email" aria-readonly="true" />
      </Field>
      <Field label="Name">
        <TextBox autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} disabled={busy} />
      </Field>
      {error ? <p className="text-sm text-rose">{error}</p> : null}
      {notice ? <p className="text-sm text-fog">{notice}</p> : null}
      <button type="submit" className={`${buttonClass.ghost} w-full`} disabled={busy || !name.trim()}>
        {busy ? "Saving" : "Save name"}
      </button>
    </form>
  );
}

export function ChangePasswordPanel() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmNext, setConfirmNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function save() {
    if (busy) return;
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
      setNotice("Password saved. Use it the next time you sign in.");
    } catch (cause) {
      setError(accountError(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-3 rounded-lg border border-line bg-ink/40 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="flex items-center gap-2">
        <KeyRound className="size-3.5 text-mint" aria-hidden />
        <p className="text-xs font-bold uppercase tracking-wider">Change password</p>
      </div>
      <p className="text-xs leading-5 text-fog">Use this while you are signed in. A forgotten password still uses the email reset and the recovery key. The recovery key does not change.</p>
      <Field label="Current password">
        <PasswordBox autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
      </Field>
      <Field label="New password">
        <PasswordBox autoComplete="new-password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} />
      </Field>
      <Field label="Confirm new password">
        <PasswordBox autoComplete="new-password" value={confirmNext} onChange={(event) => setConfirmNext(event.target.value)} />
      </Field>
      {error ? <p className="text-sm text-rose">{error}</p> : null}
      {notice ? <p className="text-sm text-fog">{notice}</p> : null}
      <button type="submit" className={`${buttonClass.primary} w-full`} disabled={busy}>
        {busy ? "Saving" : "Save password"}
      </button>
    </form>
  );
}
