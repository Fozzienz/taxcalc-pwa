"use client";

import { useState } from "react";
import { accountError, saveAccountName, skipAccountNamePrompt } from "@/lib/account";
import { buttonClass, Field, Modal, TextBox } from "@/components/ui";

export function NamePrompt({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await saveAccountName(name);
      onDone();
    } catch (cause) {
      setError(accountError(cause));
      setBusy(false);
    }
  }

  async function skip() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await skipAccountNamePrompt();
      onDone();
    } catch (cause) {
      setError(accountError(cause));
      setBusy(false);
    }
  }

  return (
    <Modal title="What should we call you?" onClose={() => void skip()}>
      <p className="text-sm leading-6 text-fog">Add your name so the account is easier to recognise. You can add or change it later in the menu, under Account.</p>
      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Field label="Name">
          <TextBox autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} disabled={busy} />
        </Field>
        {error ? <p className="text-sm text-rose">{error}</p> : null}
        <button type="submit" className={buttonClass.primary} disabled={busy}>
          {busy ? "Saving" : "Save name"}
        </button>
        <button type="button" className={buttonClass.ghost} disabled={busy} onClick={() => void skip()}>
          Not now
        </button>
      </form>
    </Modal>
  );
}
