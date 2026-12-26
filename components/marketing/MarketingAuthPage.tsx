import Link from "next/link";
import { AuthScreen } from "@/components/AuthScreen";

export function MarketingAuthPage({ mode }: { mode: "signin" | "signup" }) {
  return (
    <div>
      <p className="px-4 pt-6 text-center text-sm">
        <Link href="/" className="font-semibold text-mint hover:underline">
          Back to DeductaRoo
        </Link>
      </p>
      <AuthScreen startMode={mode} />
    </div>
  );
}
