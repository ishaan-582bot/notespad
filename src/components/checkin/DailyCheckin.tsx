"use client";

import { useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/ui/cn";

export default function DailyCheckin() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    prompt: string;
    myAnswer: string | null;
    partnerAnswer: string | null;
    revealed: boolean;
    partnerResponded: boolean;
  } | null>(null);
  const [answer, setAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/checkin");
      const json = await res.json();
      if (json.ok) {
        setData(json);
        setAnswer(json.myAnswer || "");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async () => {
    if (!answer.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer }),
      });
      if (res.ok) {
        await fetchData();
      }
    } catch (err) {
      alert("Failed to save answer");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="h-[280px] w-full rounded-[2.5rem] border border-foreground/5 bg-foreground/5 animate-pulse flex flex-col items-center justify-center space-y-4">
        <div className="h-6 w-3/4 bg-foreground/10 rounded-full" />
        <div className="h-24 w-11/12 bg-foreground/10 rounded-3xl" />
      </div>
    );
  }

  if (!data) return null;

  const isAnswered = !!data.myAnswer;
  const showReveal = data.revealed && isAnswered;

  return (
    <div className="group relative overflow-hidden rounded-[2.5rem] border border-foreground/10 bg-background/60 p-8 transition-all hover:bg-background/80 hover:shadow-2xl">
      {/* Background soft glow */}
      <div className="absolute inset-x-0 -top-24 bottom-2/3 -z-10 bg-accent/15 blur-[120px] transition-all group-hover:opacity-100 opacity-60" />

      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent/80">
            Today&apos;s Prompt
          </span>
          <div className="flex -space-x-1">
            <div className={cn("h-4 w-4 rounded-full border-2 border-background shadow-sm", isAnswered ? "bg-accent" : "bg-foreground/10")} title="You" />
            <div className={cn("h-4 w-4 rounded-full border-2 border-background shadow-sm", data.partnerResponded ? "bg-accent" : "bg-foreground/10")} title="Partner" />
          </div>
        </div>

        <h3 className="mt-4 font-serif text-xl sm:text-2xl leading-tight text-foreground/90 max-w-sm">
          {data.prompt}
        </h3>

        <div className="mt-8 flex-1">
          {!isAnswered ? (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4">
              <textarea
                placeholder="Share your thoughts..."
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                className="w-full min-h-[120px] rounded-3xl border border-foreground/10 bg-background/50 p-5 text-sm transition-all focus:border-accent/40 focus:outline-none focus:ring-4 focus:ring-accent/5"
              />
              <button
                disabled={!answer.trim() || isSubmitting}
                onClick={handleSubmit}
                className="w-full h-14 rounded-2xl bg-accent px-8 font-bold text-background shadow-lg shadow-accent/20 transition-all hover:bg-accent/90 hover:scale-[1.01] active:scale-[0.98] disabled:opacity-50"
              >
                {isSubmitting ? "Saving..." : "Record Answer ✨"}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-[2rem] border border-foreground/5 bg-foreground/5 p-6 animate-in fade-in zoom-in-95">
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted/60">Your reflection</span>
                  <p className="mt-3 text-sm font-medium leading-relaxed italic text-foreground/80">
                    &ldquo;{data.myAnswer}&rdquo;
                  </p>
                </div>

                <div className={cn(
                  "relative rounded-[2rem] border border-foreground/5 transition-all overflow-hidden p-6",
                  showReveal ? "bg-accent/5 border-accent/10" : "bg-foreground/5 grayscale-[0.8] opacity-60"
                )}>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted/60">Partner&apos;s answer</span>
                  
                  {showReveal ? (
                    <p className="mt-3 text-sm font-medium leading-relaxed italic text-foreground/80 animate-in fade-in-0 duration-700">
                      &ldquo;{data.partnerAnswer}&rdquo;
                    </p>
                  ) : (
                    <div className="mt-4 flex flex-col items-center justify-center py-4 text-center">
                      <div className="h-8 w-8 rounded-full bg-foreground/10 flex items-center justify-center text-xs animate-bounce mb-2">🔒</div>
                      <p className="text-[10px] font-medium text-muted uppercase tracking-wider">
                        {data.partnerResponded ? "Waiting for reveal" : "Waiting for partner"}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {!showReveal && (
                <div className="flex items-center justify-center gap-2 text-[10px] uppercase font-bold tracking-[0.2em] text-muted/60 bg-foreground/5 py-3 rounded-full">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                  Revealing at midnight or when both answered
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
