"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useRoom, LiveblocksProvider, RoomProvider } from "@liveblocks/react";
import { getYjsProviderForRoom } from "@liveblocks/yjs";
import "@excalidraw/excalidraw/index.css";
import * as Y from "yjs";
import { exportToBlob } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { ExcalidrawBinding } from "@mizuka-wu/y-excalidraw";
import { supabase } from "@/lib/supabase/client";

const Excalidraw = dynamic(
  async () => (await import("@excalidraw/excalidraw")).Excalidraw,
  { ssr: false },
);

type CollaborativeExcalidrawBoardProps = {
  roomId: string;
};

function pickColorLight(color: string) {
  // If it's in #RRGGBB format, make an 8-digit version with ~20% alpha.
  if (/^#[0-9a-fA-F]{6}$/.test(color)) return `${color}33`;
  return color;
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function blobToDataUrl(blob: Blob) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function DrawingInner({ roomId }: { roomId: string }) {
  const room = useRoom();
  const excalidrawRootRef = useRef<HTMLDivElement | null>(null);

  const [excalidrawApi, setExcalidrawApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [initialSceneLoaded, setInitialSceneLoaded] = useState(false);

  const pendingSceneRef = useRef<unknown | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const bindingRef = useRef<ExcalidrawBinding | null>(null);
  const didSeedRef = useRef(false);

  const [userInfo, setUserInfo] = useState<{ displayName: string; avatarColor: string } | null>(null);

  const yjsProvider = useMemo(() => {
    return getYjsProviderForRoom(room);
  }, [room]);

  const yDoc = yjsProvider.getYDoc();
  const yElements = yDoc.getArray<Y.Map<unknown>>("elements");
  const yAssets = yDoc.getMap<unknown>("assets");

  useEffect(() => {
    const mql = window.matchMedia?.("(prefers-color-scheme: dark)");
    const update = () => setTheme(mql?.matches ? "dark" : "light");
    update();
    if (!mql) return;
    // Some browsers require addEventListener; others only support addListener.
    try {
      mql.addEventListener("change", update);
      return () => mql.removeEventListener("change", update);
    } catch {
      mql.addListener(update);
      return () => mql.removeListener(update);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (cancelled) return;
      if (error || !user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, avatar_color")
        .eq("id", user.id)
        .maybeSingle();

      if (cancelled) return;
      const displayName =
        profile?.display_name ?? user.email?.split("@")[0] ?? "Nestmate";
      const avatarColor = profile?.avatar_color ?? "#2d5a27";

      setUserInfo({ displayName, avatarColor });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!userInfo) return;
    yjsProvider.awareness.setLocalStateField("user", {
      name: userInfo.displayName,
      color: userInfo.avatarColor,
      colorLight: pickColorLight(userInfo.avatarColor),
    });
  }, [userInfo, yjsProvider]);

  const loadInitialScene = useCallback(async () => {
    try {
      const res = await fetch(`/api/drawing/board?roomId=${encodeURIComponent(roomId)}`);
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; sceneJson?: unknown };
      if (!res.ok) return null;
      return json.sceneJson ?? null;
    } catch {
      return null;
    }
  }, [roomId]);

  const [initialScene, setInitialScene] = useState<unknown | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const scene = await loadInitialScene();
      if (cancelled) return;
      setInitialScene(scene);
      setInitialSceneLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadInitialScene]);

  useEffect(() => {
    if (!excalidrawApi) return;
    if (!excalidrawRootRef.current) return;
    if (bindingRef.current) return;

    const undoManager = new Y.UndoManager(yElements);
    bindingRef.current = new ExcalidrawBinding(
      yElements,
      yAssets,
      excalidrawApi,
      yjsProvider.awareness as any,
      {
        excalidrawDom: excalidrawRootRef.current,
        undoManager,
      },
    );

    return () => {
      // Cleanup binding if the component is ever unmounted.
      bindingRef.current?.destroy();
      bindingRef.current = null;
    };
  }, [excalidrawApi, yAssets, yElements, yjsProvider]);

  useEffect(() => {
    if (!excalidrawApi) return;
    if (didSeedRef.current) {
      return;
    }

    // If the shared Yjs doc already has content, we don't want to override it.
    const hasYjsElements =
      typeof yElements.length === "number" ? yElements.length > 0 : false;

    type SceneJsonShape = {
      elements?: unknown[];
      appState?: unknown;
      files?: unknown;
    };

    const hasSavedElements =
      !hasYjsElements &&
      Array.isArray((initialScene as SceneJsonShape | null)?.elements) &&
      (initialScene as SceneJsonShape).elements!.length > 0;

    if (hasSavedElements) {
      const updateArg = initialScene as unknown as Parameters<
        ExcalidrawImperativeAPI["updateScene"]
      >[0];
      excalidrawApi.updateScene(updateArg);
      didSeedRef.current = true;
    }
  }, [excalidrawApi, initialScene, yElements]);

  const saveSceneToSupabase = useCallback(
    async (sceneData: unknown) => {
      setSaveStatus("saving");
      try {
        const res = await fetch("/api/drawing/board", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roomId, sceneJson: sceneData }),
        });

        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          setSaveStatus("idle");
          return { ok: false as const, error: json?.error ?? "SAVE_FAILED" };
        }

        setSaveStatus("saved");
        setTimeout(() => setSaveStatus("idle"), 1200);
        return { ok: true as const };
      } catch {
        setSaveStatus("idle");
        return { ok: false as const, error: "SAVE_FAILED" };
      }
    },
    [roomId],
  );

  const scheduleSave = useCallback(
    (sceneData: unknown) => {
      pendingSceneRef.current = sceneData;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        if (!pendingSceneRef.current) return;
        void saveSceneToSupabase(pendingSceneRef.current);
      }, 1200);
    },
    [saveSceneToSupabase],
  );

  const onExportPng = useCallback(async () => {
    if (!excalidrawApi) return;
    const container = excalidrawRootRef.current;
    const width = container?.clientWidth ?? 1100;
    const height = container?.clientHeight ?? 650;

    const elements = excalidrawApi.getSceneElements();
    const appState = excalidrawApi.getAppState();
    const files = excalidrawApi.getFiles();

    const blob = await exportToBlob({
      elements,
      appState,
      files,
      getDimensions: () => ({ width, height, scale: 2 }),
      mimeType: "image/png",
      exportPadding: 10,
    });

    downloadBlob(blob, "nestpad-drawing.png");
  }, [excalidrawApi]);

  const onExportPdf = useCallback(async () => {
    if (!excalidrawApi) return;
    // Import the browser bundle explicitly so SSR doesn't pull the node build.
    // @ts-ignore
    const jsPdfMod = await import("jspdf/dist/jspdf.es.min.js");
    const JsPDF = jsPdfMod.default;
    const container = excalidrawRootRef.current;
    const width = container?.clientWidth ?? 1100;
    const height = container?.clientHeight ?? 650;

    const elements = excalidrawApi.getSceneElements();
    const appState = excalidrawApi.getAppState();
    const files = excalidrawApi.getFiles();

    const blob = await exportToBlob({
      elements,
      appState,
      files,
      getDimensions: () => ({ width, height, scale: 2 }),
      mimeType: "image/png",
      exportPadding: 10,
    });

    const dataUrl = await blobToDataUrl(blob);
    const img = new Image();
    img.src = dataUrl;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
    });

    // Convert px -> mm for jsPDF. 1in = 96px and 1in = 25.4mm.
    const pxToMm = (px: number) => (px * 25.4) / 96;
    const imgW = pxToMm(img.width);
    const imgH = pxToMm(img.height);

    const orientation = img.width >= img.height ? "landscape" : "portrait";
    const pdf = new JsPDF({
      orientation,
      unit: "mm",
      format: [Math.max(40, imgW), Math.max(40, imgH)],
    });

    pdf.addImage(dataUrl, "PNG", 0, 0, Math.max(40, imgW), Math.max(40, imgH));
    pdf.save("nestpad-drawing.pdf");
  }, [excalidrawApi]);

  const onSaveSnapshot = useCallback(async () => {
    if (!excalidrawApi) return;
    setSaveStatus("saving");
    try {
      const container = excalidrawRootRef.current;
      const width = container?.clientWidth ?? 1100;
      const height = container?.clientHeight ?? 650;

      const elements = excalidrawApi.getSceneElements();
      const appState = excalidrawApi.getAppState();
      const files = excalidrawApi.getFiles();

      const blob = await exportToBlob({
        elements,
        appState,
        files,
        getDimensions: () => ({ width, height, scale: 2 }),
        mimeType: "image/png",
        exportPadding: 10,
      });

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) throw new Error("Not logged in");

      const storagePath = `drawing_assets/${roomId}/${user.id}/${Date.now()}_snapshot.png`;

      const { error: uploadError } = await supabase.storage
        .from("drawing_assets")
        .upload(storagePath, blob, { contentType: "image/png", upsert: false });

      if (uploadError) throw uploadError;

      const res = await fetch("/api/drawing/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ boardId: roomId, storagePath, assetType: "png" }),
      });

      if (!res.ok) throw new Error("API error");

      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch {
      setSaveStatus("idle");
      alert("Failed to save snapshot to assets.");
    }
  }, [excalidrawApi, roomId]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-foreground/10 bg-background/70 px-4 py-3">
        <div className="min-w-[160px]">
          <div className="text-sm font-medium">Shared Drawing</div>
          <div className="text-xs text-muted mt-1">
            {saveStatus === "saving"
              ? "Saving…"
              : saveStatus === "saved"
                ? "Saved"
                : !initialSceneLoaded
                  ? "Loading…"
                  : "Live collaboration"}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onSaveSnapshot()}
            disabled={!excalidrawApi || saveStatus === "saving"}
            className="h-[44px] rounded-xl bg-accent text-background px-4 font-medium transition-colors hover:opacity-95 disabled:opacity-60 flex items-center gap-2"
          >
            📸 Save to Assets
          </button>
          <button
            type="button"
            onClick={() => void onExportPng()}
            disabled={!excalidrawApi}
            className="h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-4 font-medium transition-colors hover:bg-foreground/5 disabled:opacity-60"
          >
            Export PNG
          </button>
          <button
            type="button"
            onClick={() => void onExportPdf()}
            disabled={!excalidrawApi}
            className="h-[44px] rounded-xl border border-foreground/10 bg-background/70 px-4 font-medium transition-colors hover:bg-foreground/5 disabled:opacity-60"
          >
            Export PDF
          </button>
        </div>
      </div>

      <div
        ref={excalidrawRootRef}
        className="relative w-full h-[70dvh] min-h-[420px] rounded-3xl border border-foreground/10 bg-background/60 overflow-hidden"
      >
        <Excalidraw
          excalidrawAPI={(api) => setExcalidrawApi(api)}
          onPointerUpdate={(payload) => bindingRef.current?.onPointerUpdate(payload)}
          onChange={(elements, appState, files) => {
            // Persist the latest scene. We debounce to avoid excessive writes.
            scheduleSave({ elements, appState, files });
          }}
          theme={theme}
        />
      </div>
    </div>
  );
}

export default function CollaborativeExcalidrawBoard({
  roomId,
}: CollaborativeExcalidrawBoardProps) {
  return (
    <LiveblocksProvider authEndpoint="/api/liveblocks-token">
      <RoomProvider id={roomId} initialPresence={{}} initialStorage={{}}>
        <DrawingInner roomId={roomId} />
      </RoomProvider>
    </LiveblocksProvider>
  );
}

