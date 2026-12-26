import type { Metadata } from "next";
import { MarketingAuthPage } from "@/components/marketing/MarketingAuthPage";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to DeductaRoo and open the encrypted records on this device.",
};

export default function LoginPage() {
  return <MarketingAuthPage mode="signin" />;
}
