"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase/client";
import VoiceRecorder from "@/components/voice/VoiceRecorder";
import VoicePlayer from "@/components/voice/VoicePlayer";

type VoiceNote = {
  id: string;
  ownerId: string;
  visibility: string;
  audioUrl: string;
  durationSeconds: number | null;
  createdAt: string;
  owner: {
    id: string;
    display_name?: string | null;
    avatar_color?: string | null;
  };
};

type NotebookNote = {
  id: string;
  title: string;
};

export default function VoicePage() {
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Attach modal state
  const [attachingNoteId, setAttachingNoteId] = useState<string | null>(null);
  const [notebookNotes, setNotebookNotes] = useState<NotebookNote[]>([]);
  const [selectedNotebookNoteId, setSelectedNotebookNoteId] = useState("");
  const [loadingNotebook, setLoadingNotebook] = useState(false);

  // Delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchNotes = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/voice/notes");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.error ?? "Failed to load voice notes");
        return;
      }
      setNotes(json?.notes ?? []);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotes();
  }, [fetchNotes]);

  async function handleRecordingComplete(blob: Blob, durationSeconds: number) {
    setUploading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) {
        setError("You must be logged in.");
        return;
      }

      const ext = blob.type.includes("webm") ? "webm" : "mp4";
      const storagePath = `${user.id}/${Date.now()}_recording.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("voice_notes")
        .upload(storagePath, blob, { contentType: blob.type, upsert: false });

      if (uploadError) {
        setError(uploadError.message);
        return;
      }

      const res = await fetch("/api/voice/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storagePath,
          durationSeconds,
          visibility: "shared",
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.error ?? "Failed to save voice note");
        return;
      }

      setSuccessMsg("Voice note saved! 🎙️");
      setTimeout(() => setSuccessMsg(null), 3000);
      await fetchNotes();
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(noteId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/voice/notes?id=${encodeURIComponent(noteId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setConfirmDeleteId(null);
        await fetchNotes();
      } else {
        const json = await res.json().catch(() => ({}));
        setError(json?.error ?? "Failed to delete");
      }
    } finally {
      setBusy(false);
    }
  }

  async function openAttachModal(voiceNoteId: string) {
    setAttachingNoteId(voiceNoteId);
    setSelectedNotebookNoteId("");
    setLoadingNotebook(true);

    try {
      const res = await fetch("/api/notebook/note");
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        const fetchedNotes = (json?.notes ?? []).map(
          (n: { id: string; title: string }) => ({
            id: n.id,
            title: n.title || "Untitled note",
          }),
        );
        setNotebookNotes(fetchedNotes);
        if (fetchedNotes.length > 0) {
          setSelectedNotebookNoteId(fetchedNotes[0].id);
        }
      }
    } finally {
      setLoadingNotebook(false);
    }
  }

  async function attachToNote() {
    if (!attachingNoteId || !selectedNotebookNoteId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/voice/notes/attach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voiceNoteId: attachingNoteId,
          noteId: selectedNotebookNoteId,
        }),
      });
      if (res.ok) {
        setAttachingNoteId(null);
        setSuccessMsg("Voice note attached to page! 📌");
        setTimeout(() => setSuccessMsg(null), 3000);
      } else {
        const json = await res.json().catch(() => ({}));
        setError(json?.error ?? "Failed to attach");
      }
    } finally {
      setBusy(false);
    }
  }

  function formatDuration(seconds: number | null) {
    if (!seconds) return "0:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function relativeTime(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
  }

  return (
    <div className="px-5 pt-7 pb-6 lg:px-10 lg:pt-10 max-w-3xl">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">Voice Notes</h1>
          <p className="mt-1 text-sm text-muted">
            Record audio messages for your nestmate. Both of you can listen.
          </p>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-800 dark:text-red-200">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-accent">
            {successMsg}
          </div>
        )}

        {/* Recorder */}
        <VoiceRecorder onRecordingComplete={handleRecordingComplete} disabled={uploading} />

        {uploading && (
          <div className="rounded-2xl border border-foreground/10 bg-background/70 px-4 py-3 text-sm text-muted flex items-center gap-2">
            <div className="h-4 w-4 border-2 border-accent/40 border-t-accent rounded-full animate-spin" />
            Uploading voice note…
          </div>
        )}

        {/* Notes list */}
        <div>
          <h2 className="font-serif text-xl mb-4">Your Voice Notes</h2>

          {busy && notes.length === 0 ? (
            <div className="rounded-3xl border border-foreground/10 bg-background/70 p-5 text-sm text-muted">
              Loading…
            </div>
          ) : notes.length === 0 ? (
            <div className="rounded-3xl border border-foreground/10 bg-background/70 p-8 text-center">
              <div className="text-4xl mb-3">🎙️</div>
              <div className="text-sm text-muted">
                No voice notes yet. Record your first one above!
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {notes.map((note) => (
                <article
                  key={note.id}
                  className="rounded-3xl border border-foreground/10 bg-background/70 p-4"
                >
                  {/* Header */}
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{
                        backgroundColor: note.owner.avatar_color ?? "#2d5a27",
                      }}
                    >
                      {(note.owner.display_name ?? "U")[0].toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">
                        {note.owner.display_name ?? "Nestmate"}
                      </div>
                      <div className="text-xs text-muted">
                        {relativeTime(note.createdAt)} · {formatDuration(note.durationSeconds)}
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void openAttachModal(note.id)}
                        className="h-8 rounded-xl border border-foreground/10 px-2.5 text-xs font-medium hover:bg-foreground/5 transition-colors"
                        title="Attach to notebook page"
                      >
                        📌
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(note.id)}
                        className="h-8 rounded-xl border border-red-500/20 text-red-600 dark:text-red-400 px-2.5 text-xs font-medium hover:bg-red-500/10 transition-colors"
                        title="Delete"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>

                  {/* Player */}
                  <VoicePlayer
                    src={note.audioUrl}
                    durationSeconds={note.durationSeconds}
                  />
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delete confirmation modal */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDeleteId(null);
          }}
        >
          <div className="bg-background/95 backdrop-blur-md rounded-3xl border border-foreground/10 p-6 max-w-sm w-full shadow-2xl">
            <h3 className="font-serif text-xl text-center">Delete voice note?</h3>
            <p className="mt-2 text-sm text-muted text-center">
              This will permanently delete the recording. This cannot be undone.
            </p>
            <div className="mt-5 flex gap-3">
              <button
                onClick={() => void handleDelete(confirmDeleteId)}
                disabled={busy}
                className="h-[44px] flex-1 rounded-2xl bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-60 transition-colors"
              >
                {busy ? "Deleting…" : "Yes, delete"}
              </button>
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="h-[44px] flex-1 rounded-2xl border border-foreground/10 font-medium hover:bg-foreground/5 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attach to notebook modal */}
      {attachingNoteId && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAttachingNoteId(null);
          }}
        >
          <div className="bg-background/95 backdrop-blur-md rounded-3xl border border-foreground/10 p-5 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="font-serif text-xl">Attach to notebook page</h3>
              <button
                type="button"
                onClick={() => setAttachingNoteId(null)}
                className="h-9 rounded-xl border border-foreground/10 px-3 text-sm font-medium hover:bg-foreground/5"
              >
                Close
              </button>
            </div>

            {loadingNotebook ? (
              <div className="text-sm text-muted py-4">Loading notebook pages…</div>
            ) : notebookNotes.length === 0 ? (
              <div className="text-sm text-muted py-4">
                No notebook pages found. Create one first in the Notebook tab.
              </div>
            ) : (
              <>
                <label className="flex flex-col gap-2">
                  <span className="text-sm font-medium">Select a page</span>
                  <select
                    value={selectedNotebookNoteId}
                    onChange={(e) => setSelectedNotebookNoteId(e.target.value)}
                    className="h-[44px] rounded-2xl border border-foreground/10 bg-background/60 px-3 outline-none text-sm"
                  >
                    {notebookNotes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void attachToNote()}
                    disabled={busy || !selectedNotebookNoteId}
                    className="h-[44px] flex-1 rounded-2xl bg-accent text-background px-5 font-medium hover:opacity-95 disabled:opacity-60 transition-colors"
                  >
                    Attach
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttachingNoteId(null)}
                    className="h-[44px] rounded-2xl border border-foreground/10 px-5 font-medium hover:bg-foreground/5 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
