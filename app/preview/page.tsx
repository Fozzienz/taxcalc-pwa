import { Suspense } from "react";
import { MarketingPreview } from "@/components/marketing/MarketingPreview";
import { latestPublishedVersion, readChangelog } from "@/lib/changelog";
import { parseUiTheme } from "@/lib/display";
import { isMarketingScreen } from "@/lib/marketingSample";

async function PreviewBody({
  searchParams,
}: {
  searchParams: Promise<{ screen?: string; theme?: string }>;
}) {
  const params = await searchParams;
  const screen = isMarketingScreen(params.screen) ? params.screen : "summary";
  const theme = parseUiTheme(params.theme ?? null);
  const changelogVersion = latestPublishedVersion(readChangelog().releases);
  return <MarketingPreview screen={screen} theme={theme} changelogVersion={changelogVersion} />;
}

export default function PreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ screen?: string; theme?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-full bg-ink" />}>
      <PreviewBody searchParams={searchParams} />
    </Suspense>
  );
}
