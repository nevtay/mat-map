import { NeuButton } from "@/components/ui/NeuButton";

export function ZoomControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onFit,
}: {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
}) {
  return (
    <div
      className="mm-bar mm-float absolute z-20 flex items-center gap-2 rounded-2xl bg-base p-1.5 shadow-nm"
      style={{
        left: "max(16px, env(safe-area-inset-left, 0px))",
        bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <NeuButton
        className="h-9 w-9 rounded-xl text-lg"
        onClick={onZoomOut}
        aria-label="Zoom out"
      >
        −
      </NeuButton>
      <button
        type="button"
        onClick={onFit}
        title="Fit map to screen"
        className="h-9 min-w-[64px] rounded-xl px-2 font-mono text-xs tabular-nums shadow-nm-in-sm"
      >
        {Math.round(zoom * 100)}%
      </button>
      <NeuButton
        className="h-9 w-9 rounded-xl text-lg"
        onClick={onZoomIn}
        aria-label="Zoom in"
      >
        +
      </NeuButton>
    </div>
  );
}
