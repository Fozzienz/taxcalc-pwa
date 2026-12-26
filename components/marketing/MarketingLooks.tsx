export function MarketingLooks() {
  return (
    <section id="looks" className="scroll-mt-20 border-b border-line py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-black sm:text-3xl">Three looks</h2>
          <p className="mt-3 text-sm leading-6 text-fog">
            Switch between Modern, 80's Retro, and Outback Australia anytime in the menu. Achievements can stay on or be turned off. The records stay encrypted on this device either way.
          </p>
        </div>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <article className="rounded-2xl border border-line bg-panel/50 p-5">
            <h3 className="text-sm font-bold">Modern Fintech</h3>
            <p className="mt-2 text-sm leading-6 text-fog">The Default look. Clean figures, and Dark, Light, or System.</p>
          </article>
          <article className="rounded-2xl border border-line bg-panel/50 p-5">
            <h3 className="text-sm font-bold">80's Retro</h3>
            <p className="mt-2 text-sm leading-6 text-fog">The 80's look. Saved trips are cassettes. This look stays dark.</p>
          </article>
          <article className="rounded-2xl border border-line bg-panel/50 p-5">
            <h3 className="text-sm font-bold">Outback Australia</h3>
            <p className="mt-2 text-sm leading-6 text-fog">Warm ironbark, red dirt, and ochre. Saved trips are road signs. This look stays dark.</p>
          </article>
        </div>
      </div>
    </section>
  );
}
