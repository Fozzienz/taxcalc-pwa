"use client";

import { useState } from "react";
import { buttonClass, Field, Modal, TextBox } from "@/components/ui";

export function AdminDeleteUserModal({
  user,
  token,
  onClose,
  onDeleted,
}: {
  user: { id: string; name: string; email: string };
  token: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [confirmEmail, setConfirmEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = confirmEmail.trim().toLowerCase() === user.email.trim().toLowerCase() && !busy;

  async function remove() {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ confirmEmail: confirmEmail.trim() }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "The account could not be deleted.");
      onDeleted();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The account could not be deleted.");
      setBusy(false);
    }
  }

  return (
    <Modal title="Delete account and data" onClose={busy ? () => undefined : onClose}>
      <p className="text-sm leading-6 text-fog">
        This removes {user.name || user.email}&apos;s sign-in, the encrypted records stored with the account, and the receipt files. That is the same outcome as them using Delete account and data. DeductaRoo cannot bring any of it back.
      </p>
      <p className="mt-3 rounded-lg border border-rose/40 bg-rose/10 px-3 py-2 text-sm text-rose">
        A zip they already saved is the only copy that would remain. Signing up again starts empty.
      </p>
      <p className="mt-3 text-sm text-fog">
        Account: <span className="text-paper">{user.email}</span>
      </p>
      <div className="mt-4">
        <Field label={`Type ${user.email} to confirm`}>
          <TextBox value={confirmEmail} autoComplete="off" spellCheck={false} disabled={busy} onChange={(event) => setConfirmEmail(event.target.value)} />
        </Field>
      </div>
      {error ? <p className="mt-3 text-sm text-rose">{error}</p> : null}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className={buttonClass.ghost} disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className={buttonClass.danger} disabled={!ready} onClick={() => void remove()}>
          {busy ? "Deleting…" : "Delete account and data"}
        </button>
      </div>
    </Modal>
  );
}
