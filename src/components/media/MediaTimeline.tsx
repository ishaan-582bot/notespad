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

export default function MediaTimeline({ items }: { items: MediaItem[] }) {
  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => {
        const url = item.optimizedThumbnailUrl ?? item.optimizedUrl;
        const when = new Date(item.createdAt).toLocaleString();
        return (
          <article
            key={item.id}
            className="rounded-3xl border border-foreground/10 bg-background/70 p-4 flex gap-4"
          >
            <div className="h-[88px] w-[88px] rounded-2xl border border-foreground/10 overflow-hidden bg-background/60 flex items-center justify-center shrink-0">
              {item.mediaKind === "image" && url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={item.caption ?? "Media"} className="h-full w-full object-cover" />
              ) : item.mediaKind === "video" && url ? (
                <video src={url} className="h-full w-full object-cover" muted playsInline />
              ) : (
                <div className="text-xs text-muted">Media</div>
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
  );
}

