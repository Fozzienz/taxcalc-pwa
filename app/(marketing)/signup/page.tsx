import type { Metadata } from "next";
import { MarketingAuthPage } from "@/components/marketing/MarketingAuthPage";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a DeductaRoo account. The Terms and the Privacy Policy must be agreed before the account is created.",
};

export default function SignupPage() {
  return <MarketingAuthPage mode="signup" />;
}
