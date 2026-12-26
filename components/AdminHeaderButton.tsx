import Link from "next/link";
import { Shield } from "lucide-react";
import { isAdminEmail } from "@/lib/adminAccess";

export function AdminHeaderButton({ email }: { email: string | null }) {
  if (!isAdminEmail(email, undefined)) return null;

  return (
    <Link
      href="/admin"
      className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-mint/40 bg-mint/10 px-2 py-2 text-xs font-semibold text-mint shadow-sm transition hover:border-mint/60 hover:bg-mint/15 sm:px-2.5"
      aria-label="Admin"
    >
      <Shield className="size-3.5" />
      <span className="hidden md:inline">Admin</span>
    </Link>
  );
}
