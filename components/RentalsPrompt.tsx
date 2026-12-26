"use client";

import { Modal, buttonClass } from "@/components/ui";

export function RentalsPrompt({ onChoose }: { onChoose: (enabled: boolean) => void }) {
  return (
    <Modal title="Turn on rentals?" onClose={() => onChoose(false)}>
      <p className="text-sm leading-6 text-fog">
        Rentals keeps investment property records: the rent you were paid, and the expenses you paid. You can leave it off for now.
      </p>
      <p className="mt-3 text-sm leading-6 text-fog">If you choose no, you can turn rentals on anytime in the menu, under Features.</p>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button type="button" className={buttonClass.primary} onClick={() => onChoose(true)}>
          Turn on rentals
        </button>
        <button type="button" className={buttonClass.ghost} onClick={() => onChoose(false)}>
          Not now
        </button>
      </div>
    </Modal>
  );
}
