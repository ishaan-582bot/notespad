"use client";

import "@liveblocks/react-tiptap/styles.css";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Image from "@tiptap/extension-image";
import { LiveblocksProvider, RoomProvider } from "@liveblocks/react";
import { useIsEditorReady, useLiveblocksExtension } from "@liveblocks/react-tiptap";
import type { Editor } from "@tiptap/react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/ui/cn";

type TipTapEditorProps = {
  roomId: string;
};

function Toolbar({
  editor,
  onInsertDrawingClick,
}: {
  editor: Editor | null;
  onInsertDrawingClick: () => void;
}) {
  if (!editor) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-foreground/10 bg-background/60 p-3">
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        disabled={!editor.can().chain().focus().toggleBold().run()}
        className={cn(
          "h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-3 text-sm font-medium transition-colors hover:bg-foreground/5",
          editor.isActive("bold") && "border-accent bg-accent/10 text-accent",
        )}
      >
        Bold
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        disabled={!editor.can().chain().focus().toggleItalic().run()}
        className={cn(
          "h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-3 text-sm font-medium transition-colors hover:bg-foreground/5",
          editor.isActive("italic") && "border-accent bg-accent/10 text-accent",
        )}
      >
        Italic
      </button>

      <div className="h-8 w-px bg-foreground/10" aria-hidden="true" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={cn(
          "h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-3 text-sm font-medium transition-colors hover:bg-foreground/5",
          editor.isActive("heading", { level: 1 }) &&
            "border-accent bg-accent/10 text-accent",
        )}
      >
        H1
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={cn(
          "h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-3 text-sm font-medium transition-colors hover:bg-foreground/5",
          editor.isActive("heading", { level: 2 }) &&
            "border-accent bg-accent/10 text-accent",
        )}
      >
        H2
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={cn(
          "h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-3 text-sm font-medium transition-colors hover:bg-foreground/5",
          editor.isActive("heading", { level: 3 }) &&
            "border-accent bg-accent/10 text-accent",
        )}
      >
        H3
      </button>

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={cn(
          "h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-3 text-sm font-medium transition-colors hover:bg-foreground/5",
          editor.isActive("bulletList") && "border-accent bg-accent/10 text-accent",
        )}
      >
        Bullets
      </button>

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleTaskList().run()}
        className={cn(
          "h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-3 text-sm font-medium transition-colors hover:bg-foreground/5",
          editor.isActive("taskList") && "border-accent bg-accent/10 text-accent",
        )}
      >
        Checklist
      </button>

      <div className="h-8 w-px bg-foreground/10" aria-hidden="true" />
      <button
        type="button"
        onClick={onInsertDrawingClick}
        className="h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-3 text-sm font-medium transition-colors hover:bg-foreground/5 text-accent"
      >
        🖼️ Insert Drawing
      </button>
    </div>
  );
}

function TipTapInner({ roomId }: { roomId: string }) {
  const isReady = useIsEditorReady();
  const liveblocksExtension = useLiveblocksExtension({
    // Liveblocks will inject the initial HTML content into the shared Yjs doc once.
    initialContent: "<h2>Our Nest</h2><p>Start writing together...</p>",
  });

  const editor = useEditor(
    {
      editable: true,
      extensions: [
        StarterKit.configure({}),
        Heading.configure({ levels: [1, 2, 3] }),
        TaskList,
        TaskItem,
        Image.configure({
          HTMLAttributes: {
            class: "rounded-xl border border-foreground/10 my-4 max-w-full h-auto",
          },
        }),
        liveblocksExtension,
      ],
      editorProps: {
        attributes: {
          class:
            "w-full outline-none prose prose-sm max-w-none focus:outline-none",
        },
      },
    },
    [],
  );

  // Ensure the shared note row exists in Supabase so versions & share links work.
  const [noteExists, setNoteExists] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [versions, setVersions] = useState<
    Array<{ id: string; created_at: string; doc_json: unknown }>
  >([]);

  const [drawingModalOpen, setDrawingModalOpen] = useState(false);
  const [drawingsLoading, setDrawingsLoading] = useState(false);
  const [drawings, setDrawings] = useState<
    Array<{ id: string; publicUrl: string; createdAt: string }>
  >([]);

  async function loadDrawings() {
    setDrawingsLoading(true);
    try {
      const res = await fetch("/api/drawing/assets");
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setDrawings(json.assets || []);
      }
    } finally {
      setDrawingsLoading(false);
    }
  }

  function handleInsertDrawing(url: string) {
    if (!editor) return;
    editor.chain().focus().setImage({ src: url }).run();
    setDrawingModalOpen(false);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/notebook/note?roomId=${encodeURIComponent(roomId)}`,
        );
        if (!res.ok) return;
        const json = (await res.json()) as { noteId?: string };
        if (!cancelled && json?.noteId) {
          setNoteExists(true);
        }
      } catch {
        // Ignore: unauthenticated users will simply have disabled snapshot UI.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [roomId]);

  async function saveSnapshot() {
    if (!editor || !isReady) return;
    setToast(null);
    const docJson = editor.getJSON();

    const res = await fetch("/api/notebook/versions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, docJson }),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setToast(json?.error ?? "Save failed");
      return;
    }
    setToast("Saved snapshot");
    if (historyOpen) {
      await loadVersions();
    }
  }

  async function createShareLink() {
    if (!editor || !isReady) return;
    setToast(null);
    const docJson = editor.getJSON();

    const res = await fetch("/api/notebook/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, docJson }),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setToast(json?.error ?? "Share failed");
      return;
    }

    const shareUrl = `${window.location.origin}${json?.sharePath ?? ""}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setToast("Share link copied");
    } catch {
      setToast(`Share link ready: ${shareUrl}`);
    }
  }

  async function loadVersions() {
    setHistoryLoading(true);
    try {
      const res = await fetch(
        `/api/notebook/versions?roomId=${encodeURIComponent(roomId)}`,
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return;
      setVersions(json?.versions ?? []);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function restoreVersion(versionDoc: unknown) {
    if (!editor || !isReady) return;
    editor.commands.setContent(
      versionDoc as unknown as Parameters<typeof editor.commands.setContent>[0],
    );
    await saveSnapshot();
  }

  return (
    <div className="flex flex-col gap-3">
      <Toolbar
        editor={isReady ? editor : null}
        onInsertDrawingClick={async () => {
          setDrawingModalOpen(true);
          await loadDrawings();
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!noteExists || !isReady || !editor}
          onClick={saveSnapshot}
          className="h-[44px] rounded-xl bg-accent text-background px-4 font-medium transition-colors hover:opacity-95 disabled:opacity-60"
        >
          Save snapshot
        </button>
        <button
          type="button"
          disabled={!noteExists || !isReady || !editor}
          onClick={createShareLink}
          className="h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-4 font-medium transition-colors hover:bg-foreground/5 disabled:opacity-60"
        >
          Create share link
        </button>
        <button
          type="button"
          disabled={!noteExists || !isReady || !editor}
          onClick={async () => {
            setHistoryOpen(true);
            await loadVersions();
          }}
          className="h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-4 font-medium transition-colors hover:bg-foreground/5 disabled:opacity-60"
        >
          History
        </button>
      </div>

      {toast ? (
        <div className="rounded-2xl border border-foreground/10 bg-background/60 px-3 py-2 text-sm">
          {toast}
        </div>
      ) : null}

      <div className="rounded-3xl border border-foreground/10 bg-background/70 p-3">
        <EditorContent editor={editor} />
      </div>

      {historyOpen ? (
        <div className="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm p-3 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-2xl rounded-3xl border border-foreground/10 bg-background/90 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-serif text-xl">Last 10 saves</h3>
              <button
                type="button"
                className="h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-4 font-medium transition-colors hover:bg-foreground/5"
                onClick={() => setHistoryOpen(false)}
              >
                Close
              </button>
            </div>

            {historyLoading ? (
              <div className="mt-4 text-sm text-muted">Loading…</div>
            ) : (
              <div className="mt-4 space-y-2 max-h-[65vh] overflow-auto pr-1">
                {versions.length === 0 ? (
                  <div className="text-sm text-muted">No snapshots yet.</div>
                ) : (
                  versions.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-foreground/10 bg-background/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-xs text-muted">
                          {new Date(v.created_at).toLocaleString()}
                        </div>
                        <button
                          type="button"
                          onClick={() => restoreVersion(v.doc_json)}
                          className="h-[38px] rounded-xl border border-accent/30 bg-accent/10 px-3 text-xs font-medium text-accent transition-colors hover:opacity-95"
                        >
                          Restore
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {drawingModalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm p-3 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-2xl rounded-3xl border border-foreground/10 bg-background/90 p-4">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="font-serif text-xl">Insert Drawing</h3>
              <button
                type="button"
                className="h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-4 font-medium transition-colors hover:bg-foreground/5"
                onClick={() => setDrawingModalOpen(false)}
              >
                Cancel
              </button>
            </div>

            {drawingsLoading ? (
              <div className="text-sm text-muted">Loading drawings…</div>
            ) : drawings.length === 0 ? (
              <div className="text-sm text-muted">
                No drawings saved to assets yet. Go to the drawing board and save a snapshot first!
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 overflow-y-auto max-h-[60vh] pr-2">
                {drawings.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleInsertDrawing(d.publicUrl)}
                    className="group relative aspect-video overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/5 transition-all hover:ring-2 hover:ring-accent"
                  >
                    <img
                      src={d.publicUrl}
                      alt="Drawing snapshot"
                      className="absolute inset-0 h-full w-full object-contain p-1"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-2 text-left text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
                      {new Date(d.createdAt).toLocaleDateString()}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function TipTapEditor({ roomId }: TipTapEditorProps) {
  // RoomProvider is where Liveblocks hooks (including react-tiptap) read the room ID.
  return (
    <LiveblocksProvider authEndpoint="/api/liveblocks-token">
      <RoomProvider id={roomId} initialPresence={{}} initialStorage={{}}>
        <TipTapInner roomId={roomId} />
      </RoomProvider>
    </LiveblocksProvider>
  );
}

