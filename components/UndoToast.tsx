"use client";

import { useEffect, useRef, useState } from "react";

const VISIBLE_MS = 3000;

/** Says what was logged and offers Undo for about three seconds. Pointing at it or focusing it keeps it open. */
export function UndoToast({ message, onUndo, onDone }: { message: string; onUndo: () => void; onDone: () => void }) {
  const [held, setHeld] = useState(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(() => onDoneRef.current(), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [held]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 sm:bottom-8">
      <div
        role="status"
        className="dr-undo-toast pointer-events-auto flex max-w-full items-center gap-3 rounded-xl border border-mint/50 bg-panel py-1.5 pl-4 pr-1.5 text-sm text-paper shadow-xl"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setHeld(true);
        }}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        <span className="min-w-0 break-words">{message}</span>
        <button type="button" className="focus-ring min-h-11 shrink-0 rounded-lg px-3 font-semibold text-mint" onClick={onUndo}>
          Undo
        </button>
      </div>
    </div>
  );
}
