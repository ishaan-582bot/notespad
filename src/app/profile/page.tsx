export default function ProfilePage() {
  return (
    <div className="px-5 pt-7 pb-6 lg:px-10 lg:pt-10">
      <div>
        <h1 className="font-serif text-3xl tracking-tight">Profile</h1>
        <p className="mt-1 text-sm text-muted">
          Display name, avatar color, and your nest identity.
        </p>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="rounded-3xl border border-foreground/10 bg-background/70 p-5 lg:col-span-1">
          <div className="h-20 w-20 rounded-3xl bg-accent/15 border border-foreground/10" />
          <div className="mt-4 h-6 w-40 rounded-xl bg-background/60 border border-foreground/10" />
          <div className="mt-2 h-4 w-56 rounded-xl bg-background/60 border border-foreground/10" />
        </section>
        <section className="rounded-3xl border border-foreground/10 bg-background/70 p-5 lg:col-span-2">
          <div className="h-64 rounded-2xl border border-foreground/10 bg-background/60" />
        </section>
      </div>
    </div>
  );
}

