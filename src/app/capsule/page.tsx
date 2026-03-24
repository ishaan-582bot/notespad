"use client";

import { useEffect, useState, useCallback } from "react";
import CapsuleCard from "@/components/capsule/CapsuleCard";
import CreateCapsuleModal from "@/components/capsule/CreateCapsuleModal";
import { cn } from "@/lib/ui/cn";

export default function CapsulePage() {
  const [capsules, setCapsules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"sealed" | "unsealed">("sealed");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [unsealing, setUnsealing] = useState(false);

  const fetchCapsules = useCallback(async () => {
    try {
      const res = await fetch("/api/capsules");
      const json = await res.json();
      if (json.ok) {
        setCapsules(json.capsules || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCapsules();
  }, [fetchCapsules]);

  const onTriggerUnseal = async () => {
    setUnsealing(true);
    try {
      const res = await fetch("/api/capsules/unseal", { method: "POST" });
      const json = await res.json();
      if (json.ok && json.count > 0) {
        await fetchCapsules();
      }
    } finally {
      setUnsealing(false);
    }
  };

  const sealed = capsules.filter((c) => c.status === "sealed");
  const unsealed = capsules.filter((c) => c.status === "unsealed");

  return (
    <div className="px-5 pt-7 pb-20 lg:px-10 lg:pt-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div>
          <h1 className="font-serif text-4xl tracking-tight text-foreground/90 leading-tight">Time Capsule</h1>
          <p className="mt-2 text-sm text-muted max-w-md">
            Sealed memories, unlocked at the right moment. Send artifacts to your future selves.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex h-14 items-center justify-center rounded-3xl bg-accent px-8 font-bold text-background shadow-xl shadow-accent/20 transition-all hover:bg-accent/90 hover:scale-[1.02] active:scale-[0.98]"
        >
          Seal a New Capsule 🔒
        </button>
      </div>

      <div className="mt-12">
        <div className="flex items-center gap-1 rounded-2xl border border-foreground/10 bg-background/50 p-1 w-fit">
          <button
            onClick={() => setActiveTab("sealed")}
            className={cn(
              "px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === "sealed" 
                ? "bg-background text-foreground shadow-sm shadow-foreground/5" 
                : "text-muted hover:text-foreground hover:bg-foreground/5"
            )}
          >
            Sealed ({sealed.length})
          </button>
          <button
            onClick={() => setActiveTab("unsealed")}
            className={cn(
              "px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === "unsealed" 
                ? "bg-background text-foreground shadow-sm shadow-foreground/5" 
                : "text-muted hover:text-foreground hover:bg-foreground/5"
            )}
          >
            Unsealed ({unsealed.length})
          </button>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-[320px] rounded-[2rem] border border-foreground/5 bg-foreground/5 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {activeTab === "sealed" && (
                <>
                  {sealed.length === 0 ? (
                    <div className="flex flex-col items-center justify-center min-h-[400px] text-center p-10 rounded-[3rem] border border-dashed border-foreground/10 bg-background/30">
                      <div className="h-20 w-20 rounded-full border border-foreground/10 flex items-center justify-center text-3xl mb-4 grayscale opacity-40">🔒</div>
                      <h3 className="font-serif text-xl text-foreground/80">No sealed capsules yet</h3>
                      <p className="mt-2 text-sm text-muted max-w-xs">Start a tradition by sealing a note or a photo to be uncovered later.</p>
                    </div>
                  ) : (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {sealed.map((c) => (
                        <CapsuleCard key={c.id} capsule={c} />
                      ))}
                    </div>
                  )}
                  
                  <div className="mt-12 flex flex-col items-center justify-center p-8 rounded-3xl border border-foreground/5 bg-foreground/5 text-center">
                    <p className="text-xs text-muted mb-4 font-medium uppercase tracking-[0.1em]">Testing Utilities</p>
                    <button
                      onClick={onTriggerUnseal}
                      disabled={unsealing}
                      className="px-6 py-3 rounded-2xl border border-accent/30 bg-accent/5 text-accent text-sm font-bold transition-all hover:bg-accent/10 active:scale-95 disabled:opacity-50"
                    >
                      {unsealing ? "Checking dates…" : "Manually trigger unseal sweep ⚡"}
                    </button>
                    <p className="mt-2 text-[10px] text-muted">This simulates the background cron job that usually runs every minute.</p>
                  </div>
                </>
              )}

              {activeTab === "unsealed" && (
                <>
                  {unsealed.length === 0 ? (
                    <div className="flex flex-col items-center justify-center min-h-[400px] text-center p-10 rounded-[3rem] border border-dashed border-foreground/10 bg-background/30">
                      <div className="h-20 w-20 rounded-full border border-foreground/10 flex items-center justify-center text-3xl mb-4 grayscale opacity-40">📦</div>
                      <h3 className="font-serif text-xl text-foreground/80">Nothing revealed yet</h3>
                      <p className="mt-2 text-sm text-muted max-w-xs">Patience is a virtue! Your capsules will appear here once their unlock time arrives.</p>
                    </div>
                  ) : (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {unsealed.map((c) => (
                        <CapsuleCard key={c.id} capsule={c} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>

      <CreateCapsuleModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={fetchCapsules}
      />
    </div>
  );
}


