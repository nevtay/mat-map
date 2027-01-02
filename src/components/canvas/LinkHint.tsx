import { NeuButton } from "@/components/ui/NeuButton";

export function LinkHint({ onCancel }: { onCancel: () => void }) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-24 z-10 -translate-x-1/2">
      <div
        className="pointer-events-auto flex items-center gap-3 whitespace-nowrap rounded-full bg-base px-4 py-2 text-sm shadow-nm"
        data-overlay
      >
        <span className="h-2 w-2 rounded-full bg-accent" />
        <span>Tap the step to connect to</span>
        <NeuButton
          variant="pill-accent"
          className="px-3 py-1 text-xs"
          onClick={onCancel}
        >
          Cancel
        </NeuButton>
      </div>
    </div>
  );
}
