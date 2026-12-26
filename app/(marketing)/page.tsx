import type { Metadata } from "next";
import { MarketingHome } from "@/components/marketing/MarketingHome";

export const metadata: Metadata = {
  title: { absolute: "DeductaRoo — Australian Tax Deduction Log" },
  description:
    "Log receipts, working-from-home hours, vehicle kilometres, and depreciating assets for myTax. Records are encrypted on this device before they are stored. Not tax advice, and it does not lodge.",
};

export default function HomePage() {
  return <MarketingHome />;
}
