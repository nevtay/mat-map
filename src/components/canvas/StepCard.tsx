import { memo, useLayoutEffect, useRef } from "react";
import { getCategory } from "@/config/categories";
import type { Step } from "@/types";

interface Props {
  step: Step;
  selected: boolean;
  linkTarget: boolean;
  dragging: boolean;
  onMeasure: (id: string, w: number, h: number) => void;
  onOpen: (id: string) => void;
}

/** A step on the canvas. Pointer handling lives in MindMapCanvas (via data-node / data-handle). */
export const StepCard = memo(function StepCard({
  step,
  selected,
  linkTarget,
  dragging,
  onMeasure,
  onOpen,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const cat = getCategory(step.category);
  const meta = [
    step.notes.trim() ? "Notes" : "",
    step.media.length ? `${step.media.length} media` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  useLayoutEffect(() => {
    const el = ref.current;
    if (el) onMeasure(step.id, el.offsetWidth, el.offsetHeight);
  });

  const cls = [
    "mm-node rounded-[22px] bg-base px-4 pb-3.5 pt-3 shadow-nm",
    selected && "sel",
    linkTarget && "linktarget",
    dragging && "dragging",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={ref}
      className={cls}
      data-node={step.id}
      style={{ left: step.x, top: step.y }}
      tabIndex={0}
      role="button"
      aria-label={step.title || "Untitled step"}
      aria-pressed={selected}
      onKeyDown={(e) => e.key === "Enter" && onOpen(step.id)}
    >
      <div className="flex items-center gap-1.5">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ background: cat.color }}
        />
        <span className="label" style={{ fontSize: 9.5 }}>
          {cat.name}
        </span>
      </div>
      <div
        className="display mt-1 text-[22px] font-bold uppercase leading-[1.05]"
        style={{ overflowWrap: "anywhere" }}
      >
        {step.title || <span className="text-ink3">Untitled</span>}
      </div>
      {meta && (
        <div className="mt-2 inline-flex rounded-full px-2 py-0.5 text-[11px] text-ink2 shadow-nm-in-sm">
          {meta}
        </div>
      )}
      <span
        className="mm-handle bg-base shadow-nm-sm"
        data-handle={step.id}
        title="Drag to connect"
        aria-hidden="true"
      />
    </div>
  );
});
