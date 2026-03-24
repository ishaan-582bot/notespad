"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/ui/cn";

type ActivityEvent = {
  id: string;
  event_type: string;
  actor_id: string;
  created_at: string;
  actor: {
    id: string;
    display_name: string | null;
    avatar_color: string | null;
    avatar_image_path: string | null;
  };
  metadata: any;
};

export default function ActivityFeed() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const formatEvent = (event: ActivityEvent) => {
    const name = event.actor?.display_name || "Someone";
    switch (event.event_type) {
      case "note_edited": return "updated a shared thought";
      case "photo_added": return "uploaded new moments to the album";
      case "capsule_sealed": return "sealed a future memory 🔒";
      case "capsule_unsealed": return "unlocked a hidden treasure 📦";
      case "drawing_saved": return "captured a drawing snapshot 🎨";
      case "voice_note_added": return "recorded a new voice note 🎙️";
      case "daily_checkin_answered": return "shared today's reflection ✨";
      default: return "shared something new";
    }
  };

  const getTimeAgo = (dateStr: string) => {
    const seconds = Math.floor((new Date().getTime() - new Date(dateStr).getTime()) / 1000);
    if (seconds < 60) return "just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  const fetchInitialEvents = useCallback(async () => {
    const { data, error } = await supabase
      .from("activity_events")
      .select(`
        *,
        actor:profiles (
          id,
          display_name,
          avatar_color,
          avatar_image_path
        )
      `)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("Error fetching activity events:", error);
    } else {
      setEvents(data as any[] || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchInitialEvents();

    // Subscribe to new events
    const channel = supabase
      .channel("activity-updates")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "activity_events" },
        async (payload) => {
          // Fetch the full record with join for the new event
          const { data, error } = await supabase
            .from("activity_events")
            .select(`
              *,
              actor:profiles (
                id,
                display_name,
                avatar_color,
                avatar_image_path
              )
            `)
            .eq("id", payload.new.id)
            .single();

          if (!error && data) {
            setEvents((prev) => [data as any, ...prev].slice(0, 20));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchInitialEvents]);

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex gap-4 p-4 rounded-3xl border border-foreground/5 bg-foreground/5 animate-pulse">
            <div className="h-10 w-10 rounded-2xl bg-foreground/10" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/3 bg-foreground/10 rounded" />
              <div className="h-3 w-2/3 bg-foreground/10 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="text-center py-12 px-6 rounded-[2.5rem] border border-dashed border-foreground/10 bg-background/30">
        <p className="text-sm text-muted italic">A quiet nest… go ahead and share a note or photo together!</p>
      </div>
    );
  }

  return (
    <div className="relative space-y-3">
      {/* Decorative timeline line */}
      <div className="absolute left-9 top-8 bottom-8 w-[1px] bg-gradient-to-b from-foreground/10 via-foreground/5 to-transparent pointer-events-none" />
      
      {events.map((event) => (
        <div 
          key={event.id}
          className="group relative flex gap-4 p-4 rounded-[1.75rem] border border-transparent transition-all hover:border-foreground/10 hover:bg-background/80 hover:shadow-2xl hover:shadow-foreground/5 animate-in fade-in slide-in-from-right-4 duration-500"
        >
          <div className="relative flex-shrink-0 z-10">
            <div 
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-background shadow-md",
                !event.actor?.avatar_color && "bg-accent/10 text-accent",
              )}
              style={event.actor?.avatar_color ? { backgroundColor: event.actor.avatar_color } : {}}
            >
              {event.actor?.avatar_image_path ? (
                <img 
                  src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/profiles/${event.actor.avatar_image_path}`}
                  alt=""
                  className="h-full w-full rounded-2xl object-cover"
                />
              ) : (
                <span className="text-xs font-bold uppercase tracking-widest text-white">
                  {(event.actor?.display_name || "?").charAt(0)}
                </span>
              )}
            </div>
            {/* Action Icon Sub-dot */}
            <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border border-background bg-foreground/10 flex items-center justify-center text-[8px] bg-background">
              {event.event_type.includes('photo') && '📸'}
              {event.event_type.includes('note') && '✏️'}
              {event.event_type.includes('capsule') && '🔒'}
              {event.event_type.includes('drawing') && '🖌️'}
              {event.event_type.includes('voice') && '🎙️'}
              {event.event_type.includes('checkin') && '✨'}
            </div>
          </div>

          <div className="flex-1 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold tracking-tight text-foreground/90">
                {event.actor?.display_name || "Someone"}
              </span>
              <span className="text-[10px] font-medium uppercase tracking-widest text-muted/60">
                {getTimeAgo(event.created_at)}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted/80 leading-relaxed font-medium">
              {formatEvent(event)}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
