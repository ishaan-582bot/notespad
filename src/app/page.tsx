export default function Home() {
  return (
    <div className="px-5 pt-7 pb-6 lg:px-10 lg:pt-10">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">Nest Feed</h1>
          <p className="mt-1 text-sm text-muted">
            A warm, real-time snapshot of your shared space.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="rounded-3xl border border-foreground/10 bg-background/70 p-5 lg:col-span-1">
          <h2 className="font-serif text-xl">Daily check-in</h2>
          <p className="mt-1 text-sm text-muted">
            What&apos;s on your mind today?
          </p>
          <div className="mt-4">
            <div className="h-[112px] rounded-2xl border border-foreground/10 bg-background/60 p-3 text-sm text-foreground/50 flex items-start">
              Answer UI comes next.
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-muted">
            <div className="h-2 w-2 rounded-full bg-accent" />
            Both answers are revealed at midnight.
          </div>
        </section>

        <section className="rounded-3xl border border-foreground/10 bg-background/70 p-5 lg:col-span-2">
          <h2 className="font-serif text-xl">Activity</h2>
          <p className="mt-1 text-sm text-muted">
            Notes, photos, drawings, and capsules appear here.
          </p>
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-foreground/10 bg-background/60 p-3 text-sm text-foreground/60">
              Waiting for your first event.
            </div>
            <div className="rounded-2xl border border-foreground/10 bg-background/60 p-3 text-sm text-foreground/60">
              Activity feed will subscribe once auth is wired.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
