/** First paint for the home screen, before the animated splash takes over. */
export function InstantBootSplash() {
  return (
    <div
      id="taxtrack-instant-boot-splash"
      aria-hidden
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#070c18",
        pointerEvents: "none",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="theme-logo-default" src="/assets/default/logo.svg" alt="" width={280} height={220} style={{ width: "min(220px, 62vw)", height: "auto" }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="theme-logo-retro" src="/assets/retro/logo.svg" alt="" width={280} height={209} style={{ width: "min(220px, 62vw)", height: "auto" }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="theme-logo-outback" src="/assets/outback/logo.svg" alt="" width={280} height={209} style={{ width: "min(220px, 62vw)", height: "auto" }} />
    </div>
  );
}
