export default function VoicePage() {
  return (
    <div className="px-5 pt-7 pb-6 lg:px-10 lg:pt-10">
      <div>
        <h1 className="font-serif text-3xl tracking-tight">Voice Notes</h1>
        <p className="mt-1 text-sm text-muted">
          Record + transcribe with Whisper comes next.
        </p>
      </div>

      <div className="mt-6 rounded-3xl border border-foreground/10 bg-background/70 p-5">
        <div className="h-[260px] rounded-2xl border border-foreground/10 bg-background/60" />
      </div>
    </div>
  );
}

