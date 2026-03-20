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

export default function MediaGrid({ items }: { items: MediaItem[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const thumb =
          item.mediaKind === "image"
            ? item.optimizedThumbnailUrl ?? item.optimizedUrl
            : item.optimizedThumbnailUrl ?? item.optimizedUrl;

        return (
          <article
            key={item.id}
            className="rounded-3xl border border-foreground/10 bg-background/70 p-3 overflow-hidden"
          >
            <div className="aspect-[4/3] rounded-2xl border border-foreground/10 bg-background/60 overflow-hidden">
              {item.mediaKind === "image" ? (
                thumb ? (
                  <img
                    src={thumb}
                    alt={item.caption ?? "Media"}
                    className="h-full w-full object-cover"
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
            </div>

            <div className="mt-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                {item.caption ? (
                  <div className="text-sm font-medium truncate">
                    {item.caption}
                  </div>
                ) : (
                  <div className="text-sm font-medium text-muted">Untitled</div>
                )}
                {item.emojiTags.length > 0 ? (
                  <div className="mt-1 text-xs text-muted truncate">
                    {item.emojiTags.join(" ")}
                  </div>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <div
                  className="h-9 w-9 rounded-2xl border border-foreground/10 flex items-center justify-center"
                  style={{
                    backgroundColor: item.uploader.avatar_color ?? "rgba(45,90,39,0.15)",
                    color: item.uploader.avatar_color ?? "#2d5a27",
                  }}
                  aria-label="Uploader avatar"
                >
                  <span className="text-[10px] font-semibold">
                    {(item.uploader.display_name ?? "U").slice(0, 1).toUpperCase()}
                  </span>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

