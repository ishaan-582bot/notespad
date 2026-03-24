"use client";

import * as React from "react";

type MediaItem = {
  id: string;
  mediaKind: "image" | "video";
  optimizedUrl: string | null;
  optimizedThumbnailUrl: string | null;
  caption: string | null;
  emojiTags: string[];
  createdAt: string;
  uploader: {
    id: string;
    display_name?: string | null;
    avatar_color?: string | null;
    avatar_image_path?: string | null;
  };
};

type Props = {
  items: MediaItem[];
  onItemClick?: (item: MediaItem) => void;
};

function groupByDay(items: MediaItem[]) {
  const groups: { label: string; dateKey: string; items: MediaItem[] }[] = [];
  const map = new Map<string, MediaItem[]>();

  for (const item of items) {
    const d = new Date(item.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const existing = map.get(key);
    if (existing) {
      existing.push(item);
    } else {
      const arr = [item];
      map.set(key, arr);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      let label: string;
      if (key === formatDateKey(today)) {
        label = "Today";
      } else if (key === formatDateKey(yesterday)) {
        label = "Yesterday";
      } else {
        label = d.toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: d.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
        });
      }
      groups.push({ label, dateKey: key, items: arr });
    }
  }

  return groups;
}

function formatDateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function MediaTimeline({ items, onItemClick }: Props) {
  const groups = React.useMemo(() => groupByDay(items), [items]);

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.dateKey}>
          <div className="flex items-center gap-3 mb-3">
            <div className="h-2 w-2 rounded-full bg-accent/60" />
            <h3 className="text-sm font-semibold text-accent/80">{group.label}</h3>
            <div className="flex-1 h-px bg-foreground/8" />
          </div>

          <div className="flex flex-col gap-3 pl-4 border-l-2 border-foreground/8 ml-[3px]">
            {group.items.map((item) => {
              const url = item.optimizedThumbnailUrl ?? item.optimizedUrl;
              const when = new Date(item.createdAt).toLocaleTimeString(undefined, {
                hour: "2-digit",
                minute: "2-digit",
              });
              return (
                <article
                  key={item.id}
                  className="rounded-3xl border border-foreground/10 bg-background/70 p-4 flex gap-4 cursor-pointer transition-shadow hover:shadow-lg active:scale-[0.99] active:transition-transform"
                  onClick={() => onItemClick?.(item)}
                  onTouchEnd={(e) => {
                    e.stopPropagation();
                    onItemClick?.(item);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onItemClick?.(item);
                    }
                  }}
                >
                  <div className="relative h-[88px] w-[88px] rounded-2xl border border-foreground/10 overflow-hidden bg-background/60 flex items-center justify-center shrink-0">
                    {item.mediaKind === "image" && url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt={item.caption ?? "Media"} className="h-full w-full object-cover" draggable={false} />
                    ) : item.mediaKind === "video" && url ? (
                      <video src={url} className="h-full w-full object-cover" muted playsInline />
                    ) : (
                      <div className="text-xs text-muted">Media</div>
                    )}
                    {item.mediaKind === "video" && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="h-8 w-8 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                          <svg viewBox="0 0 24 24" fill="white" className="h-4 w-4 ml-0.5"><path d="M8 5v14l11-7z" /></svg>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {item.caption ?? "Untitled"}
                        </div>
                        {item.emojiTags.length > 0 ? (
                          <div className="text-xs text-muted mt-1 truncate">
                            {item.emojiTags.join(" ")}
                          </div>
                        ) : null}
                      </div>
                      <div className="text-xs text-muted shrink-0">{when}</div>
                    </div>

                    <div className="mt-2 flex items-center gap-2">
                      <div
                        className="h-7 w-7 rounded-2xl border border-foreground/10 flex items-center justify-center"
                        style={{
                          backgroundColor:
                            item.uploader.avatar_color ?? "rgba(45,90,39,0.15)",
                          color: item.uploader.avatar_color ?? "#2d5a27",
                        }}
                      >
                        <span className="text-[10px] font-semibold">
                          {(item.uploader.display_name ?? "U").slice(0, 1).toUpperCase()}
                        </span>
                      </div>
                      <div className="text-xs text-muted truncate">
                        {item.uploader.display_name ?? "Nestmate"}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
