import { useLayoutEffect, useRef } from "react";
import { NeuButton } from "@/components/ui/NeuButton";
import { Section } from "@/components/ui/Section";
import { useMapActions } from "@/hooks/useMapActions";
import { uid } from "@/lib/ids";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import { useToast } from "@/state/ToastContext";
import type { MindMap, Step } from "@/types";
import { CategoryPicker } from "./CategoryPicker";
import { ConnectionsList } from "./ConnectionsList";
import { MediaSection } from "./MediaSection";
import { PanelHeader } from "./PanelHeader";

export function StepEditor({ map, step }: { map: MindMap; step: Step }) {
  const { apply, endGroup, adapter } = useMapStore();
  const { select, setLinkFrom, confirmDelete, setConfirmDelete } = useEditor();
  const { deleteStep } = useMapActions();
  const toast = useToast();
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const confirming = confirmDelete === step.id;

  useLayoutEffect(() => {
    const t = titleRef.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight}px`;
  }, [step.title]);

  const update = (patch: Partial<Step>, key?: string) =>
    apply(
      { type: "updateStep", id: step.id, patch },
      key ? { key: `${key}:${step.id}` } : "push",
    );

  const upload = async (files: File[]) => {
    for (const f of files) {
      toast(`Uploading ${f.name}…`);
      try {
        const media = await adapter.upload(f);
        apply({ type: "addMedia", stepId: step.id, media });
        toast(`Added ${f.name}`, { tone: "success" });
      } catch (e) {
        toast(e instanceof Error ? e.message : "Upload failed.", {
          tone: "error",
        });
      }
    }
  };

  const duplicate = () => {
    const copy: Step = {
      ...step,
      id: uid("n"),
      x: step.x + 40,
      y: step.y + 40,
      media: step.media.map((m) => ({ ...m, id: uid() })),
    };
    apply({ type: "addStep", step: copy });
    select({ type: "node", id: copy.id });
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        upload([...e.dataTransfer.files]);
      }}
    >
      <PanelHeader label="Step" onClose={() => select(null)} />
      <label htmlFor="step-title" className="sr-only">
        Step name
      </label>
      <textarea
        id="step-title"
        ref={titleRef}
        rows={1}
        value={step.title}
        placeholder="Name this step"
        onChange={(e) => update({ title: e.target.value }, "title")}
        onBlur={endGroup}
        onKeyDown={(e) =>
          e.key === "Enter" && (e.preventDefault(), e.currentTarget.blur())
        }
        className="display mt-1 w-full resize-none rounded-2xl bg-transparent px-3 py-2.5 text-xl font-extrabold uppercase leading-6 shadow-nm-in-sm outline-none focus:shadow-nm-in md:py-2 md:text-[32px] md:leading-none"
      />

      <Section title="Type">
        <CategoryPicker
          value={step.category}
          onChange={(category) => update({ category })}
        />
      </Section>

      <Section title="Notes">
        <label htmlFor="step-notes" className="sr-only">
          Notes
        </label>
        <textarea
          id="step-notes"
          rows={5}
          value={step.notes}
          placeholder="Grips, details, common mistakes, what your coach said…"
          onChange={(e) => update({ notes: e.target.value }, "notes")}
          onBlur={endGroup}
          className="w-full resize-y rounded-2xl bg-transparent px-4 py-3 text-[15px] md:min-h-[10.6rem] leading-relaxed shadow-nm-in-sm outline-none placeholder:text-ink3 focus:shadow-nm-in"
        />
      </Section>

      <MediaSection
        media={step.media}
        onAdd={(media) => apply({ type: "addMedia", stepId: step.id, media })}
        onRemove={(mediaId) =>
          apply({ type: "removeMedia", stepId: step.id, mediaId })
        }
        onUpload={upload}
        onError={(message) => toast(message, { tone: "error" })}
      />

      <Section
        title="Connections"
        action={
          <NeuButton
            variant="pill-accent"
            className="px-3 py-1 text-xs"
            onClick={() => setLinkFrom(step.id)}
          >
            Connect to…
          </NeuButton>
        }
      >
        <ConnectionsList
          map={map}
          stepId={step.id}
          onSelect={(id) => select({ type: "edge", id })}
        />
      </Section>

      <div className="mt-8 flex flex-wrap gap-2">
        <NeuButton
          variant="pill"
          className="px-4 py-2 text-sm"
          onClick={duplicate}
        >
          Duplicate
        </NeuButton>
        {confirming ? (
          <>
            <NeuButton
              variant="pill-danger"
              className="px-4 py-2 text-sm"
              onClick={() => deleteStep(step.id)}
            >
              Delete step and its links
            </NeuButton>
            <NeuButton
              variant="pill"
              className="px-4 py-2 text-sm"
              onClick={() => setConfirmDelete(null)}
            >
              Keep
            </NeuButton>
          </>
        ) : (
          <NeuButton
            variant="pill-muted"
            className="px-4 py-2 text-sm"
            onClick={() => setConfirmDelete(step.id)}
          >
            Delete step
          </NeuButton>
        )}
      </div>
    </div>
  );
}
