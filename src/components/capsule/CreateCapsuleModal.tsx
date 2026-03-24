"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/ui/cn";

type CreateCapsuleModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
};

type ItemOption = {
  id: string;
  label: string;
  date: string;
};

export default function CreateCapsuleModal({ isOpen, onClose, onCreated }: CreateCapsuleModalProps) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [itemsLoading, setItemsLoading] = useState(false);
  
  const [payloadKind, setPayloadKind] = useState<"notebook_note" | "drawing_asset" | "media_item" | null>(null);
  const [options, setOptions] = useState<ItemOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  
  const [unlockAt, setUnlockAt] = useState("");
  const [sealedMessage, setSealedMessage] = useState("");

  useEffect(() => {
    if (!payloadKind) return;
    
    const fetchOptions = async () => {
      setItemsLoading(true);
      try {
        let url = "";
        if (payloadKind === "notebook_note") {
          const res = await fetch("/api/notebook/note");
          const json = await res.json();
          if (json.ok) {
            setOptions([{ id: json.noteId, label: "Main Shared Notebook", date: new Date().toISOString() }]);
            setSelectedId(json.noteId);
          }
        } else if (payloadKind === "drawing_asset") {
          const res = await fetch("/api/drawing/assets");
          const json = await res.json();
          if (json.ok) {
            setOptions(json.assets.map((a: any) => ({
              id: a.id,
              label: `Drawing Snapshot (${new Date(a.createdAt).toLocaleDateString()})`,
              date: a.createdAt
            })));
          }
        } else if (payloadKind === "media_item") {
          // For simplicity, we'll fetch recently added media across all albums
          // We don't have a direct "all items" endpoint yet, so we might need one or just list albums first.
          // Let's assume we can fetch them via a limit-only items query or similar.
          // For now, let's just use a placeholder or stick to Note/Drawing if it's too complex.
          // I'll try to fetch albums first then let them pick an album? No, let's just stick to Note & Drawing for the MVP if needed.
          // Actually, I'll fetch drawing assets and the note.
          setOptions([]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setItemsLoading(false);
      }
    };

    fetchOptions();
  }, [payloadKind]);

  const handleSubmit = async () => {
    if (!selectedId || !unlockAt || !payloadKind) return;
    
    setLoading(true);
    try {
      const res = await fetch("/api/capsules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unlockAt,
          sealedMessage,
          payloadKind,
          payloadId: selectedId
        })
      });
      
      if (res.ok) {
        onCreated();
        onClose();
        // Reset
        setStep(1);
        setPayloadKind(null);
        setSelectedId(null);
        setUnlockAt("");
        setSealedMessage("");
      }
    } catch (err) {
      alert("Failed to seal capsule");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <div className="w-full max-w-xl rounded-[2.5rem] border border-foreground/10 bg-background/90 p-8 shadow-2xl animate-in slide-in-from-bottom-8 duration-500">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl tracking-tight">Seal a New Memory</h2>
          <button 
            onClick={onClose}
            className="h-10 w-10 rounded-full border border-foreground/10 flex items-center justify-center hover:bg-foreground/5 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>

        <div className="mt-8">
          {step === 1 && (
            <div className="space-y-6">
              <p className="text-sm text-muted italic">First, choose what kind of digital artifact you want to seal away...</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { id: "notebook_note", label: "Notebook Note", icon: "📝" },
                  { id: "drawing_asset" as const, label: "Drawing Snapshot", icon: "🎨" },
                ].map((k) => (
                  <button
                    key={k.id}
                    onClick={() => { setPayloadKind(k.id as any); setStep(2); }}
                    className="flex flex-col items-start gap-3 rounded-3xl border border-foreground/10 bg-background/50 p-6 text-left transition-all hover:border-accent/40 hover:bg-accent/5 hover:scale-[1.02]"
                  >
                    <span className="text-3xl">{k.icon}</span>
                    <span className="font-medium text-lg">{k.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <button 
                  onClick={() => setStep(1)} 
                  className="text-xs font-bold uppercase tracking-widest text-accent hover:underline flex items-center"
                >
                  <svg className="mr-1" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                  Back to types
                </button>
                <p className="text-xs text-muted">Select an item</p>
              </div>
              
              <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2">
                {itemsLoading ? (
                  <div className="py-10 text-center text-sm text-muted animate-pulse">Loading items…</div>
                ) : options.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted italic">No items found for this category.</div>
                ) : (
                  options.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => { setSelectedId(opt.id); setStep(3); }}
                      className={cn(
                        "w-full rounded-2xl border border-foreground/5 bg-background/40 p-4 text-left transition-all hover:bg-foreground/5",
                        selectedId === opt.id && "border-accent/40 bg-accent/5"
                      )}
                    >
                      <div className="font-medium">{opt.label}</div>
                      <div className="mt-1 text-xs text-muted">{new Date(opt.date).toLocaleString()}</div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <button 
                  onClick={() => setStep(2)} 
                  className="text-xs font-bold uppercase tracking-widest text-accent hover:underline flex items-center"
                >
                  <svg className="mr-1" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                  Back to items
                </button>
                <p className="text-xs text-muted">Final Details</p>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-foreground/60 ml-1">Unlock Date & Time</label>
                  <input
                    type="datetime-local"
                    value={unlockAt}
                    onChange={(e) => setUnlockAt(e.target.value)}
                    className="w-full h-14 rounded-2xl border border-foreground/10 bg-background/50 px-4 focus:border-accent/40 focus:outline-none focus:ring-4 focus:ring-accent/5 transition-all"
                  />
                  <p className="text-[10px] text-muted ml-1 italic">When do you want this memory to unfold?</p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-foreground/60 ml-1">Sealed Message (Optional)</label>
                  <textarea
                    placeholder="Leave a hint or a sweet note for later..."
                    value={sealedMessage}
                    onChange={(e) => setSealedMessage(e.target.value)}
                    className="w-full min-h-[100px] rounded-2xl border border-foreground/10 bg-background/50 p-4 focus:border-accent/40 focus:outline-none focus:ring-4 focus:ring-accent/5 transition-all resize-none"
                  />
                </div>
              </div>

              <button
                disabled={!unlockAt || loading}
                onClick={handleSubmit}
                className="w-full h-16 rounded-2xl bg-accent text-background font-bold text-lg shadow-xl shadow-accent/20 transition-all hover:bg-accent/90 hover:scale-[1.01] active:scale-[0.98] disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed"
              >
                {loading ? "Sealing Memory…" : "Seal Time Capsule 🔒"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
