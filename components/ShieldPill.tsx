export function ShieldPill({ shielded }: { shielded: boolean }) {
  return shielded ? (
    <span className="rounded-full border border-mint/40 bg-mint/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-mint">
      Audit shielded
    </span>
  ) : (
    <span className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gold">
      Unshielded
    </span>
  );
}
