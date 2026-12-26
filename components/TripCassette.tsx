import { formatKilometres } from "@/lib/car";
import type { TripPreset } from "@/lib/types";
import { cx } from "@/components/ui";

/** A saved trip drawn as a cassette, for the Retro look. One tap logs it. */
export function TripCassette({ preset, tone, onLog }: { preset: TripPreset; tone: "teal" | "pink"; onLog: () => void }) {
  const distance = `${formatKilometres(preset.kilometres)} km`;
  return (
    <button
      type="button"
      className={cx("dr-cassette focus-ring", tone === "teal" ? "dr-cassette-teal" : "dr-cassette-pink")}
      aria-label={`Log ${preset.label}, ${distance}, for today`}
      onClick={onLog}
    >
      <span className="dr-cassette-label">
        <span className="line-clamp-2 break-words text-xs font-bold leading-4">{preset.label}</span>
        <span className="dr-figure text-xs font-bold leading-4">{distance}</span>
      </span>
      <span className="dr-cassette-window" aria-hidden>
        <span className="dr-cassette-reel" />
        <span className="dr-cassette-tape" />
        <span className="dr-cassette-reel" />
      </span>
      <span className="dr-cassette-foot" aria-hidden />
    </button>
  );
}
