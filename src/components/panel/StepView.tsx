import { Section } from "@/components/ui/Section";
import { getCategory } from "@/config/categories";
import { useEditor } from "@/state/EditorContext";
import type { MindMap, Step } from "@/types";
import { ConnectionsList } from "./ConnectionsList";
import { MediaSection } from "./MediaSection";
import { PanelHeader } from "./PanelHeader";

/** A step's details for view mode: the same content as `StepEditor`, with nothing to change. */
export function StepView({ map, step }: { map: MindMap; step: Step }) {
  const { select } = useEditor();
  const category = getCategory(step.category);

  return (
    <div>
      <PanelHeader label="Step" onClose={() => select(null)} />
      <h2
        className="display mt-1 text-xl font-extrabold uppercase leading-6 md:text-[32px] md:leading-none"
        style={{ overflowWrap: "anywhere" }}
      >
        {step.title || "Untitled"}
      </h2>
      <p className="mt-2 flex items-center gap-2 text-sm text-ink2">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ background: category.color }}
        />
        {category.name}
      </p>

      <Section title="Notes">
        <p
          className="whitespace-pre-wrap text-[15px] leading-relaxed"
          style={{ overflowWrap: "anywhere" }}
        >
          {step.notes.trim() ? step.notes : "No notes."}
        </p>
      </Section>

      <MediaSection media={step.media} readOnly />

      <Section title="Connections">
        <ConnectionsList
          map={map}
          stepId={step.id}
          onSelect={(id) => select({ type: "edge", id })}
        />
      </Section>
    </div>
  );
}
