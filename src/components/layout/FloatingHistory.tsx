import { Icon } from "@/components/ui/Icon";
import { NeuButton } from "@/components/ui/NeuButton";

/** Undo / redo pair floating over the canvas, for phones where the top bar hides them. */
export function FloatingHistory({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}) {
  return (
    <div
      className="mm-bar mm-float absolute z-20 flex items-center gap-2 rounded-2xl bg-base p-1.5 shadow-nm"
      style={{
        right: "max(16px, env(safe-area-inset-right, 0px))",
        bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <NeuButton
        className="h-10 w-10 rounded-xl"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Undo"
      >
        <Icon name="undo" />
      </NeuButton>
      <NeuButton
        className="h-10 w-10 rounded-xl"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label="Redo"
      >
        <Icon name="undo" style={{ transform: "scaleX(-1)" }} />
      </NeuButton>
    </div>
  );
}
