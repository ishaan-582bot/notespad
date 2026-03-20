"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import MediaGrid from "@/components/media/MediaGrid";
import MediaTimeline from "@/components/media/MediaTimeline";

type Album = {
  id: string;
  name: string;
  created_at: string;
};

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
  };
};

export default function AlbumPage() {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [view, setView] = useState<"grid" | "timeline">("grid");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [caption, setCaption] = useState("");
  const [emojiTags, setEmojiTags] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [newAlbumOpen, setNewAlbumOpen] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState("");

  const defaultAlbumName = "Moments";

  async function fetchAlbums(preferredAlbumId?: string) {
    setError(null);
    const res = await fetch("/api/media/albums");
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error ?? "Failed to load albums");
      return;
    }
    const nextAlbums = (json?.albums ?? []) as Album[];
    setAlbums(nextAlbums);

    if (nextAlbums.length === 0) {
      const created = await fetch("/api/media/albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: defaultAlbumName }),
      }).then((r) => r.json().catch(() => ({})));

      if (created?.album?.id) {
        const updated = [created.album as Album];
        setAlbums(updated);
        setSelectedAlbumId(preferredAlbumId ?? created.album.id);
        return;
      }
    }

    setSelectedAlbumId(preferredAlbumId ?? nextAlbums[0]?.id ?? "");
  }

  async function fetchItems(albumId: string) {
    if (!albumId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/media/items?albumId=${encodeURIComponent(albumId)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.error ?? "Failed to load media");
        return;
      }
      setItems(json?.items ?? []);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void fetchAlbums();
  }, []);

  useEffect(() => {
    void fetchItems(selectedAlbumId);
  }, [selectedAlbumId]);

  const albumOptions = useMemo(() => {
    return albums.map((a) => ({ value: a.id, label: a.name }));
  }, [albums]);

  async function onUpload() {
    if (!file || !selectedAlbumId) return;
    setBusy(true);
    setError(null);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) {
        setError("You must be logged in.");
        return;
      }

      const isVideo = file.type.startsWith("video/");
      const mediaKind: "image" | "video" = isVideo ? "video" : "image";

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
      const storagePath = `albums/${selectedAlbumId}/${user.id}/${Date.now()}_${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("media")
        .upload(storagePath, file, { contentType: file.type, upsert: false });

      if (uploadError) {
        setError(uploadError.message);
        return;
      }

      const completeRes = await fetch("/api/media/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          albumId: selectedAlbumId,
          storagePath,
          mediaKind,
          caption,
          emojiTags,
        }),
      });

      const completeJson = await completeRes.json().catch(() => ({}));
      if (!completeRes.ok) {
        setError(completeJson?.error ?? "Upload failed");
        return;
      }

      setCaption("");
      setEmojiTags("");
      setFile(null);
      await fetchItems(selectedAlbumId);
    } finally {
      setBusy(false);
    }
  }

  async function createAlbum() {
    const name = newAlbumName.trim();
    if (!name) return;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/media/albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(json?.error ?? "Failed to create album");
        return;
      }

      const createdId = json?.album?.id as string | undefined;
      setNewAlbumOpen(false);
      setNewAlbumName("");

      if (createdId) {
        await fetchAlbums(createdId);
        setSelectedAlbumId(createdId);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-5 pt-7 pb-6 lg:px-10 lg:pt-10">
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl tracking-tight">Album</h1>
            <p className="mt-1 text-sm text-muted">
              Photos and short videos, shared by both nestmates.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView("grid")}
              className={[
                "h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-4 font-medium transition-colors hover:bg-foreground/5",
                view === "grid" && "border-accent bg-accent/10 text-accent",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => setView("timeline")}
              className={[
                "h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-4 font-medium transition-colors hover:bg-foreground/5",
                view === "timeline" && "border-accent bg-accent/10 text-accent",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              Timeline
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-3xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-800 dark:text-red-200">
            {error}
          </div>
        ) : null}

        <section className="rounded-3xl border border-foreground/10 bg-background/70 p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <label className="flex flex-col gap-2 flex-1">
              <span className="text-sm font-medium">Album</span>
              <select
                value={selectedAlbumId}
                onChange={(e) => setSelectedAlbumId(e.target.value)}
                className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 outline-none"
              >
                {albumOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setNewAlbumOpen(true)}
                disabled={busy}
                className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 text-sm font-medium transition-colors hover:bg-foreground/5 disabled:opacity-60"
              >
                New album
              </button>
            </label>

            <div className="flex-1">
              <div className="text-sm font-medium mb-2">Upload</div>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={(e) => {
                  const next = e.target.files?.[0] ?? null;
                  setFile(next);
                }}
                className="block w-full text-sm text-muted"
              />
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Caption"
                  className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 text-sm outline-none flex-1"
                />
                <input
                  value={emojiTags}
                  onChange={(e) => setEmojiTags(e.target.value)}
                  placeholder="Emoji tags (comma or space)"
                  className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 text-sm outline-none flex-1"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void onUpload()}
                disabled={!file || busy}
                className="h-[44px] rounded-xl bg-accent text-background px-5 font-medium transition-colors hover:opacity-95 disabled:opacity-60"
              >
                {busy ? "Uploading..." : "Upload"}
              </button>
            </div>
          </div>
        </section>

        {newAlbumOpen ? (
          <div className="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm p-3 flex items-end sm:items-center justify-center">
            <div className="w-full max-w-md rounded-3xl border border-foreground/10 bg-background/90 p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-serif text-xl">New album</h3>
                <button
                  type="button"
                  className="h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-4 font-medium transition-colors hover:bg-foreground/5"
                  onClick={() => setNewAlbumOpen(false)}
                >
                  Close
                </button>
              </div>

              <label className="mt-4 flex flex-col gap-2">
                <span className="text-sm font-medium">Name</span>
                <input
                  value={newAlbumName}
                  onChange={(e) => setNewAlbumName(e.target.value)}
                  placeholder="e.g. Sunday strolls"
                  className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 text-sm outline-none"
                  autoFocus
                />
              </label>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={busy || !newAlbumName.trim()}
                  onClick={() => void createAlbum()}
                  className="h-[44px] rounded-2xl bg-accent text-background px-5 font-medium transition-colors hover:opacity-95 disabled:opacity-60 flex-1"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewAlbumOpen(false);
                    setNewAlbumName("");
                  }}
                  className="h-[44px] rounded-2xl border border-foreground/10 bg-background/70 px-5 font-medium transition-colors hover:bg-foreground/5"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <section className="mt-2">
          {busy && items.length === 0 ? (
            <div className="rounded-3xl border border-foreground/10 bg-background/70 p-4 text-sm text-muted">
              Loading…
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-3xl border border-foreground/10 bg-background/70 p-4 text-sm text-muted">
              No media yet. Upload the first photo or video.
            </div>
          ) : view === "grid" ? (
            <MediaGrid items={items} />
          ) : (
            <MediaTimeline items={items} />
          )}
        </section>
      </div>
    </div>
  );
}


