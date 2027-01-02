import { NeuButton } from "@/components/ui/NeuButton";
import { Section } from "@/components/ui/Section";
import { useEditor } from "@/state/EditorContext";
import type { Connection, MindMap } from "@/types";
import { PanelHeader } from "./PanelHeader";

/** A connection's details for view mode. Its steps can still be tapped to read them. */
export function ConnectionView({
  map,
  connection,
}: {
  map: MindMap;
  connection: Connection;
}) {
  const { select } = useEditor();
  const stepButton = (id: string) => {
    const step = map.nodes.find((n) => n.id === id);
    if (!step) return null;
    return (
      <NeuButton
        key={id}
        variant="pill"
        className="display block w-full rounded-2xl px-3 py-2 text-left text-2xl font-bold uppercase"
        onClick={() => select({ type: "node", id })}
      >
        {step.title || "Untitled"}
      </NeuButton>
    );
  };

  return (
    <div>
      <PanelHeader label="Connection" onClose={() => select(null)} />
      <div className="mt-2 space-y-2">
        {stepButton(connection.from)}
        <div className="pl-4 font-mono text-sm text-accent">↓ leads to</div>
        {connection.to.map(stepButton)}
      </div>
      <Section title="Trigger">
        <p
          className="whitespace-pre-wrap font-mono text-sm leading-relaxed"
          style={{ overflowWrap: "anywhere" }}
        >
          {connection.label.trim() ? connection.label : "No trigger."}
        </p>
      </Section>
    </div>
  );
}
