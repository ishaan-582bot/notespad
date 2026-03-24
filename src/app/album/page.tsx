"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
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

  // Lightbox state
  const [lightboxItem, setLightboxItem] = useState<MediaItem | null>(null);
  const [lightboxEditing, setLightboxEditing] = useState(false);
  const [editCaption, setEditCaption] = useState("");
  const [editEmoji, setEditEmoji] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void fetchItems(selectedAlbumId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // Lightbox handlers
  const openLightbox = useCallback((item: MediaItem) => {
    setLightboxItem(item);
    setLightboxEditing(false);
    setConfirmDelete(false);
    setEditCaption(item.caption ?? "");
    setEditEmoji(item.emojiTags.join(" "));
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxItem(null);
    setLightboxEditing(false);
    setConfirmDelete(false);
  }, []);

  async function handleDeleteItem() {
    if (!lightboxItem) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/media/items?id=${encodeURIComponent(lightboxItem.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        closeLightbox();
        await fetchItems(selectedAlbumId);
      } else {
        const json = await res.json().catch(() => ({}));
        setError(json?.error ?? "Failed to delete");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit() {
    if (!lightboxItem) return;
    setBusy(true);
    try {
      const res = await fetch("/api/media/items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: lightboxItem.id,
          caption: editCaption,
          emojiTags: editEmoji,
        }),
      });
      if (res.ok) {
        setLightboxEditing(false);
        // Update local state
        setItems((prev) =>
          prev.map((i) =>
            i.id === lightboxItem.id
              ? {
                  ...i,
                  caption: editCaption.trim() || null,
                  emojiTags: editEmoji
                    .split(/[\s,]+/)
                    .map((t) => t.trim())
                    .filter(Boolean),
                }
              : i,
          ),
        );
        setLightboxItem((prev) =>
          prev
            ? {
                ...prev,
                caption: editCaption.trim() || null,
                emojiTags: editEmoji
                  .split(/[\s,]+/)
                  .map((t) => t.trim())
                  .filter(Boolean),
              }
            : null,
        );
      } else {
        const json = await res.json().catch(() => ({}));
        setError(json?.error ?? "Failed to update");
      }
    } finally {
      setBusy(false);
    }
  }

  // Close lightbox on Escape key
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (confirmDelete) {
          setConfirmDelete(false);
        } else {
          closeLightbox();
        }
      }
    }
    if (lightboxItem) {
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
  }, [lightboxItem, confirmDelete, closeLightbox]);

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
              <span className="flex items-center gap-2">
                <svg viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4">
                  <rect x="1" y="1" width="6" height="6" rx="1" />
                  <rect x="9" y="1" width="6" height="6" rx="1" />
                  <rect x="1" y="9" width="6" height="6" rx="1" />
                  <rect x="9" y="9" width="6" height="6" rx="1" />
                </svg>
                Grid
              </span>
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
              <span className="flex items-center gap-2">
                <svg viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4">
                  <rect x="1" y="1" width="14" height="3" rx="1" />
                  <rect x="1" y="6" width="14" height="3" rx="1" />
                  <rect x="1" y="11" width="14" height="3" rx="1" />
                </svg>
                Timeline
              </span>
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
                + New album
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
                {busy ? "Uploading…" : "Upload"}
              </button>
            </div>
          </div>
        </section>

        {/* New album modal */}
        {newAlbumOpen ? (
          <div
            className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm p-3 flex items-end sm:items-center justify-center"
            onClick={(e) => {
              if (e.target === e.currentTarget) setNewAlbumOpen(false);
            }}
          >
            <div className="w-full max-w-md rounded-3xl border border-foreground/10 bg-background/95 backdrop-blur-md p-5 shadow-xl">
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
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newAlbumName.trim()) void createAlbum();
                  }}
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

        {/* Media items */}
        <section className="mt-2">
          {busy && items.length === 0 ? (
            <div className="rounded-3xl border border-foreground/10 bg-background/70 p-4 text-sm text-muted">
              Loading…
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-3xl border border-foreground/10 bg-background/70 p-8 text-center">
              <div className="text-4xl mb-3">📸</div>
              <div className="text-sm text-muted">
                No media yet. Upload the first photo or video.
              </div>
            </div>
          ) : view === "grid" ? (
            <MediaGrid items={items} onItemClick={openLightbox} />
          ) : (
            <MediaTimeline items={items} onItemClick={openLightbox} />
          )}
        </section>
      </div>

      {/* ───── Lightbox Modal ───── */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !confirmDelete) closeLightbox();
          }}
        >
          <div className="relative w-full max-w-3xl max-h-[90vh] overflow-auto rounded-3xl bg-background/95 backdrop-blur-md border border-foreground/10 shadow-2xl flex flex-col">
            {/* Close button */}
            <button
              onClick={closeLightbox}
              className="absolute top-3 right-3 z-10 h-10 w-10 rounded-full bg-black/30 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/50 transition-colors"
              aria-label="Close lightbox"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>

            {/* Media display */}
            <div className="bg-black/20 flex items-center justify-center min-h-[300px] max-h-[60vh]">
              {lightboxItem.mediaKind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lightboxItem.optimizedUrl ?? lightboxItem.optimizedThumbnailUrl ?? ""}
                  alt={lightboxItem.caption ?? "Media"}
                  className="max-h-[60vh] max-w-full object-contain"
                  draggable={false}
                />
              ) : (
                <video
                  src={lightboxItem.optimizedUrl ?? lightboxItem.optimizedThumbnailUrl ?? ""}
                  className="max-h-[60vh] max-w-full"
                  controls
                  autoPlay
                  playsInline
                />
              )}
            </div>

            {/* Info bar */}
            <div className="p-5">
              {lightboxEditing ? (
                <>
                  <div className="flex flex-col gap-3">
                    <input
                      value={editCaption}
                      onChange={(e) => setEditCaption(e.target.value)}
                      placeholder="Caption"
                      className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 text-sm outline-none"
                      autoFocus
                    />
                    <input
                      value={editEmoji}
                      onChange={(e) => setEditEmoji(e.target.value)}
                      placeholder="Emoji tags (space separated)"
                      className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 text-sm outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => void handleSaveEdit()}
                        disabled={busy}
                        className="h-[40px] rounded-xl bg-accent text-background px-4 text-sm font-medium hover:opacity-95 disabled:opacity-60"
                      >
                        {busy ? "Saving…" : "Save"}
                      </button>
                      <button
                        onClick={() => setLightboxEditing(false)}
                        className="h-[40px] rounded-xl border border-foreground/10 px-4 text-sm font-medium hover:bg-foreground/5"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-serif text-lg">
                        {lightboxItem.caption || "Untitled"}
                      </h3>
                      {lightboxItem.emojiTags.length > 0 && (
                        <div className="mt-1 text-sm">{lightboxItem.emojiTags.join(" ")}</div>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => setLightboxEditing(true)}
                        className="h-[40px] rounded-xl border border-foreground/10 px-3 text-sm font-medium hover:bg-foreground/5 transition-colors"
                        title="Edit caption & tags"
                      >
                        ✏️ Edit
                      </button>
                      <button
                        onClick={() => setConfirmDelete(true)}
                        className="h-[40px] rounded-xl border border-red-500/30 text-red-600 dark:text-red-400 px-3 text-sm font-medium hover:bg-red-500/10 transition-colors"
                        title="Delete this item"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-3 text-sm text-muted">
                    <div
                      className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                      style={{
                        backgroundColor: lightboxItem.uploader.avatar_color ?? "#2d5a27",
                      }}
                    >
                      {(lightboxItem.uploader.display_name ?? "U")[0].toUpperCase()}
                    </div>
                    <span>{lightboxItem.uploader.display_name ?? "Nestmate"}</span>
                    <span>·</span>
                    <span>
                      {new Date(lightboxItem.createdAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Delete confirmation overlay */}
          {confirmDelete && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-10">
              <div className="bg-background/95 backdrop-blur-md rounded-3xl border border-foreground/10 p-6 max-w-sm w-full mx-4 shadow-2xl">
                <h3 className="font-serif text-xl text-center">Delete this?</h3>
                <p className="mt-2 text-sm text-muted text-center">
                  This will permanently delete the photo/video. This action cannot be undone.
                </p>
                <div className="mt-5 flex gap-3">
                  <button
                    onClick={() => void handleDeleteItem()}
                    disabled={busy}
                    className="h-[44px] flex-1 rounded-2xl bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-60 transition-colors"
                  >
                    {busy ? "Deleting…" : "Yes, delete"}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="h-[44px] flex-1 rounded-2xl border border-foreground/10 font-medium hover:bg-foreground/5 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
