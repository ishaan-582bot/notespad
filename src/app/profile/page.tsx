"use client";

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/ui/cn";

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [avatarColor, setAvatarColor] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/profile");
      const json = await res.json();
      if (json.ok) {
        setProfile(json.profile);
        setDisplayName(json.profile.display_name || "");
        setAvatarColor(json.profile.avatar_color || "#3a6b35");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, avatarColor }),
      });
      if (res.ok) {
        await fetchProfile();
      }
    } finally {
      setSaving(false);
    }
  };

  const COLORS = ["#3a6b35", "#2d5a27", "#7b506f", "#5b6e91", "#916f5b", "#6b8e23", "#4682b4"];

  if (loading) {
    return (
      <div className="px-5 pt-7 pb-20 lg:px-10 lg:pt-10 max-w-4xl mx-auto space-y-8 animate-pulse">
        <div className="h-12 w-48 bg-foreground/10 rounded-2xl" />
        <div className="h-64 w-full bg-foreground/5 rounded-[2.5rem]" />
      </div>
    );
  }

  return (
    <div className="px-5 pt-7 pb-20 lg:px-10 lg:pt-10 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-6"
      >
        <div>
          <h1 className="font-serif text-4xl sm:text-5xl tracking-tight text-foreground/90 leading-tight">Profile</h1>
          <p className="mt-2 text-sm text-muted">Manage your nest identity and preferences.</p>
        </div>
      </motion.div>

      <div className="mt-12 grid gap-8 lg:grid-cols-3">
        {/* Avatar Preview Card */}
        <motion.section 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="lg:col-span-1 rounded-[2.5rem] border border-foreground/10 bg-card p-8 flex flex-col items-center text-center shadow-2xl shadow-black/5"
        >
          <div 
            className="h-32 w-32 rounded-[2.5rem] flex items-center justify-center text-4xl font-bold text-white shadow-xl transition-all duration-500"
            style={{ backgroundColor: avatarColor }}
          >
            {displayName.charAt(0) || "?"}
          </div>
          <h2 className="mt-6 font-serif text-xl sm:text-2xl text-foreground/90">{displayName || "Your Name"}</h2>
          <p className="mt-1 text-xs text-muted uppercase tracking-[0.2em] font-bold">Nest Member</p>
          
          <div className="mt-8 w-full h-[1px] bg-foreground/5" />
          
          <div className="mt-6 space-y-2 text-left w-full">
            <label className="text-[10px] font-bold uppercase tracking-widest text-muted/60 ml-2">Nest ID</label>
            <div className="p-3 rounded-2xl border border-foreground/5 bg-foreground/5 text-[10px] font-mono break-all opacity-60">
              {profile?.id}
            </div>
          </div>
        </motion.section>

        {/* Settings Card */}
        <motion.section 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-2 rounded-[2.5rem] border border-foreground/10 bg-card p-8 sm:p-10 shadow-2xl shadow-black/5"
        >
          <div className="space-y-8">
            <div className="space-y-4">
              <label className="text-xs font-bold uppercase tracking-[0.2em] text-foreground/60 ml-2">Display Name</label>
              <input 
                type="text"
                placeholder="What should your partner see?"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-16 rounded-2xl border border-foreground/10 bg-background/50 px-6 font-medium focus:border-accent/40 focus:outline-none focus:ring-4 focus:ring-accent/5 transition-all"
              />
            </div>

            <div className="space-y-4">
              <label className="text-xs font-bold uppercase tracking-[0.2em] text-foreground/60 ml-2">Avatar Polish</label>
              <div className="flex flex-wrap gap-3 p-1">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => setAvatarColor(color)}
                    className={cn(
                      "h-10 w-10 rounded-full transition-all hover:scale-110 active:scale-95 shadow-lg",
                      avatarColor === color ? "ring-4 ring-accent/30 scale-110" : "opacity-80"
                    )}
                    style={{ backgroundColor: color }}
                    aria-label={`Change to ${color}`}
                  />
                ))}
              </div>
            </div>

            <div className="pt-4">
              <button
                disabled={saving || !displayName.trim()}
                onClick={handleSave}
                className="w-full h-16 rounded-2xl bg-accent px-8 font-bold text-background shadow-xl shadow-accent/20 transition-all hover:bg-accent/90 hover:scale-[1.01] active:scale-[0.98] disabled:opacity-50"
              >
                {saving ? "Saving Changes..." : "Update Identity ✨"}
              </button>
            </div>
          </div>
        </motion.section>
      </div>

      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="mt-12 p-8 rounded-[2.5rem] border border-dashed border-foreground/10 bg-background/30 text-center"
      >
        <p className="text-xs text-muted leading-relaxed">
          Your information is shared only within your private nest.<br />
          Experience is tuned for two people, together.
        </p>
      </motion.div>
    </div>
  );
}

