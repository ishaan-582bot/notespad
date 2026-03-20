import CollaborativeExcalidrawBoard from "@/components/drawing/CollaborativeExcalidrawBoard";

export default function DrawingPage() {
  return (
    <div className="px-5 pt-7 pb-6 lg:px-10 lg:pt-10">
      <div>
        <h1 className="font-serif text-3xl tracking-tight">Drawing Board</h1>
        <p className="mt-1 text-sm text-muted">
          Draw together in real time, then export or save your latest scene.
        </p>
      </div>

      <div className="mt-6">
        <CollaborativeExcalidrawBoard roomId="nestpad:drawing:main" />
      </div>
    </div>
  );
}

