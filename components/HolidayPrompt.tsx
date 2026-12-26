"use client";

import { useState } from "react";
import { HOLIDAY_STATES, isAustralianState, type AustralianState } from "@/lib/holidays";
import { buttonClass, Field, inputClass, Modal } from "@/components/ui";

export function HolidayPrompt({ onChoose }: { onChoose: (state: AustralianState) => void }) {
  const [state, setState] = useState<AustralianState | "">("");
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!isAustralianState(state)) {
      setError("Choose a state or territory.");
      return;
    }
    onChoose(state);
  }

  return (
    <Modal title="Which state are you in?" onClose={() => setError("Choose a state or territory.")}>
      <p className="text-sm leading-6 text-fog">
        Public holidays follow the state or territory you choose. A local show day is marked on the calendar by you. You can change the state later in the menu.
      </p>
      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Field label="State or territory">
          <select className={inputClass} value={state} onChange={(event) => setState(event.target.value as AustralianState | "")}>
            <option value="">Choose</option>
            {HOLIDAY_STATES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        {error ? <p className="text-sm text-rose">{error}</p> : null}
        <button type="submit" className={buttonClass.primary}>
          Save state
        </button>
      </form>
    </Modal>
  );
}
