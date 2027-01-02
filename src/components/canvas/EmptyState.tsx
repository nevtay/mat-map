import { NeuButton } from "@/components/ui/NeuButton";

export function EmptyState({
  onAdd,
  viewOnly,
}: {
  onAdd: () => void;
  viewOnly: boolean;
}) {
  if (viewOnly)
    return (
      <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
        <p className="label">This map has no steps</p>
      </div>
    );
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
      <div
        className="pointer-events-auto max-w-sm rounded-[28px] bg-base p-7 text-center shadow-nm-lg"
        data-overlay
      >
        <p className="label">Empty mat</p>
        <h2 className="display mt-2 text-4xl font-extrabold uppercase">
          Start your chain
        </h2>
        <p className="mt-3 text-sm text-ink2">
          Add a position, then branch it into the sweeps, passes and submissions
          you hit from there. Double-click anywhere on the mat to drop a step.
        </p>
        <NeuButton
          variant="primary"
          className="mt-5 rounded-full px-5 py-2.5 text-sm"
          onClick={onAdd}
        >
          Add first step
        </NeuButton>
      </div>
    </div>
  );
}
