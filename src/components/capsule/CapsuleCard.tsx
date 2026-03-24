"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/ui/cn";

type CapsulePayload = {
  id: string;
  payload_kind: "notebook_note" | "drawing_asset" | "media_item";
  payload_id: string;
};

type Capsule = {
  id: string;
  unlock_at: string;
  status: "sealed" | "unsealed";
  sealed_message?: string;
  created_by: string;
  created_at: string;
  unsealed_at?: string;
  payloads?: CapsulePayload[];
};

type CapsuleCardProps = {
  capsule: Capsule;
  onUnsealAction?: () => void;
};

export default function CapsuleCard({ capsule, onUnsealAction }: CapsuleCardProps) {
  const [timeLeft, setTimeLeft] = useState<string>("");
  const isLocked = capsule.status === "sealed";
  const payload = capsule.payloads?.[0];

  useEffect(() => {
    if (!isLocked) return;

    const calculate = () => {
      const target = new Date(capsule.unlock_at).getTime();
      const now = new Date().getTime();
      const diff = target - now;

      if (diff <= 0) {
        setTimeLeft("Ready to unfold!");
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      const parts = [];
      if (days > 0) parts.push(`${days}d`);
      if (hours > 0) parts.push(`${hours}h`);
      if (mins > 0) parts.push(`${mins}m`);
      if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);

      setTimeLeft(parts.join(" "));
    };

    calculate();
    const interval = setInterval(calculate, 1000);
    return () => clearInterval(interval);
  }, [capsule.unlock_at, isLocked]);

  const getPayloadLabel = () => {
    switch (payload?.payload_kind) {
      case "notebook_note": return "A shared thought";
      case "drawing_asset": return "A drawing snapshot";
      case "media_item": return "A captured moment";
      default: return "A mystery memory";
    }
  };

  const getPayloadLink = () => {
    switch (payload?.payload_kind) {
      case "notebook_note": return `/notebook?id=${payload.payload_id}`;
      case "drawing_asset": return "/drawing"; // Could be more specific if we had board IDs
      case "media_item": return "/album";
      default: return "#";
    }
  };

  return (
    <div className={cn(
      "group relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-background/60 p-6 transition-all",
      isLocked ? "opacity-90 grayscale-[0.5]" : "hover:border-accent/40 hover:bg-background/80"
    )}>
      {/* Dynamic Background Gradient */}
      <div className={cn(
        "absolute inset-0 -z-10 bg-gradient-to-br transition-opacity duration-700 opacity-20 group-hover:opacity-40",
        isLocked ? "from-muted/40 via-transparent to-transparent" : "from-accent/40 via-transparent to-transparent"
      )} />

      <div className="flex flex-col h-full">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <h3 className="font-serif text-xl tracking-tight text-foreground/90">
              {isLocked ? "Locked Capsule" : "Revealed Moment"}
            </h3>
            <p className="mt-1 text-xs text-muted">
              Sealed {new Date(capsule.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className={cn(
            "flex h-12 w-12 items-center justify-center rounded-2xl border bg-background/80 shadow-sm transition-transform group-hover:scale-110",
            isLocked ? "border-foreground/10 text-muted" : "border-accent/30 text-accent ring-4 ring-accent/5"
          )}>
            {isLocked ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect width="20" height="8" x="2" y="3"/><line x1="12" y1="12" x2="12" y2="12"/></svg>
            )}
          </div>
        </div>

        <div className="mt-8 flex-1">
          <div className={cn(
            "rounded-2xl border border-foreground/5 bg-foreground/5 p-4 transition-all duration-500",
            isLocked && "blur-sm select-none pointer-events-none"
          )}>
            <div className="text-sm font-medium leading-relaxed italic text-foreground/80">
              {capsule.sealed_message || "No message left behind…"}
            </div>
            {!isLocked && (
              <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider">
                <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                Contents: {getPayloadLabel()}
              </div>
            )}
          </div>

          {isLocked && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
              <div className="text-2xl font-serif tracking-tight text-foreground/80 tabular-nums">
                {timeLeft}
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted/60">
                Unlock Period
              </div>
            </div>
          )}
        </div>

        <div className="mt-8">
          {isLocked ? (
            <button 
              disabled
              className="w-full h-[52px] rounded-2xl bg-foreground/5 text-muted/60 text-sm font-semibold opacity-60 cursor-not-allowed"
            >
              Unlocks {new Date(capsule.unlock_at).toLocaleDateString()}
            </button>
          ) : (
            <a 
              href={getPayloadLink()}
              className="flex w-full h-[52px] items-center justify-center rounded-2xl bg-accent text-background text-sm font-semibold transition-all hover:bg-accent/90 hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-accent/20"
            >
              View Revealed Content 
              <svg className="ml-2" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
