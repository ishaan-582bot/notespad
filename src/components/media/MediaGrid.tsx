import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";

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

export default function MediaGrid({ items, onItemClick }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <AnimatePresence mode="popLayout">
        {items.map((item, index) => {
          const thumb =
            item.mediaKind === "image"
              ? item.optimizedThumbnailUrl ?? item.optimizedUrl
              : item.optimizedThumbnailUrl ?? item.optimizedUrl;

          const when = new Date(item.createdAt);
          const relTime = formatRelativeTime(when);

          return (
            <motion.article
              layout
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.4, delay: index * 0.03, ease: [0.23, 1, 0.32, 1] }}
              key={item.id}
              className="group rounded-[2rem] border border-foreground/10 bg-card p-3 overflow-hidden cursor-pointer transition-all hover:border-accent/40 hover:shadow-2xl hover:shadow-accent/5 active:scale-[0.98]"
              onClick={() => onItemClick?.(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onItemClick?.(item);
                }
              }}
            >
              <div className="relative aspect-[4/3] rounded-2xl border border-foreground/10 bg-background/60 overflow-hidden">
                {item.mediaKind === "image" ? (
                  thumb ? (
                    <motion.img
                      whileHover={{ scale: 1.05 }}
                      transition={{ duration: 0.6 }}
                      src={thumb}
                      alt={item.caption ?? "Media"}
                      className="h-full w-full object-cover"
                      draggable={false}
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-sm text-muted">
                      Image
                    </div>
                  )
                ) : thumb ? (
                  <video
                    src={thumb}
                    className="h-full w-full object-cover"
                    muted
                    playsInline
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-sm text-muted">
                    Video
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none flex items-end p-4">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-6 w-6 rounded-full flex items-center justify-center text-white text-[9px] font-bold ring-2 ring-white/20"
                      style={{ backgroundColor: item.uploader.avatar_color ?? "#2d5a27" }}
                    >
                      {(item.uploader.display_name ?? "U")[0].toUpperCase()}
                    </div>
                    <span className="text-white text-xs font-semibold drop-shadow-md">
                      {relTime}
                    </span>
                  </div>
                </div>

                {item.mediaKind === "video" && (
                  <div className="absolute top-3 right-3 bg-black/50 backdrop-blur-md rounded-xl p-1.5 text-white">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="m7 4 12 8-12 8V4z"/></svg>
                  </div>
                )}
              </div>

              <div className="mt-4 px-1 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold tracking-tight truncate">
                    {item.caption || "A happy moment"}
                  </div>
                  {item.emojiTags.length > 0 ? (
                    <div className="mt-1 text-xs text-muted/60 truncate tracking-wide">
                      {item.emojiTags.join(" ")}
                    </div>
                  ) : (
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted/40">
                      Captured Together
                    </div>
                  )}
                </div>
                <div
                  className="h-9 w-9 shrink-0 rounded-2xl border border-foreground/10 flex items-center justify-center shadow-sm"
                  style={{
                    backgroundColor: item.uploader.avatar_color ? `${item.uploader.avatar_color}15` : "rgba(45,90,39,0.1)",
                    color: item.uploader.avatar_color ?? "#2d5a27",
                  }}
                >
                  <span className="text-[10px] font-bold">
                    {(item.uploader.display_name ?? "U").slice(0, 1).toUpperCase()}
                  </span>
                </div>
              </div>
            </motion.article>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

function formatRelativeTime(date: Date): string {
  const now = Date.now();
  const diff = now - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}
