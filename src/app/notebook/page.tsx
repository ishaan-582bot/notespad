import TipTapEditor from "@/components/editor/TipTapEditor";

export default function NotebookPage() {
  const roomId = "nestpad:notebook:main";

  return (
    <div className="px-5 pt-7 pb-6 lg:px-10 lg:pt-10">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">Notebook</h1>
          <p className="mt-1 text-sm text-muted">
            Live co-editing with cursors (prototype).
          </p>
        </div>
      </div>

      <div className="mt-6">
        <TipTapEditor roomId={roomId} />
      </div>
    </div>
  );
}

