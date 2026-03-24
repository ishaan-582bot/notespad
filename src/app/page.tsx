"use client";

import ActivityFeed from "@/components/feed/ActivityFeed";
import DailyCheckin from "@/components/checkin/DailyCheckin";

export default function Home() {
  return (
    <div className="px-5 pt-7 pb-20 lg:px-10 lg:pt-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div>
          <h1 className="font-serif text-4xl sm:text-5xl tracking-tight text-foreground/90 leading-tight">Nest Feed</h1>
          <p className="mt-2 text-sm text-muted max-w-sm">
            A warm, real-time snapshot of your shared space. Highlights from your journey together.
          </p>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-3">
        {/* Main Check-in Area */}
        <section className="lg:col-span-2 space-y-8">
          <DailyCheckin />
          
          <div className="hidden lg:block h-[1px] w-full bg-gradient-to-r from-foreground/5 via-foreground/10 to-transparent" />
          
          {/* Featured Memories/Snapshots could go here eventually */}
        </section>

        {/* Sidebar Activity Feed */}
        <aside className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <h2 className="font-serif text-2xl tracking-tight text-foreground/80">Activity</h2>
            <div className="flex h-2 w-2 rounded-full bg-accent animate-pulse" />
          </div>
          
          <div className="rounded-[2.5rem] border border-foreground/10 bg-background/40 p-2 sm:p-4 min-h-[500px]">
            <ActivityFeed />
          </div>
        </aside>
      </div>
    </div>
  );
}
