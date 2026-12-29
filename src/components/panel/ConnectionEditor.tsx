import { useLayoutEffect, useRef } from "react";
import { NeuButton } from "@/components/ui/NeuButton";
import { Section } from "@/components/ui/Section";
import { useMapActions } from "@/hooks/useMapActions";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import type { Connection, MindMap } from "@/types";
import { PanelHeader } from "./PanelHeader";

export function ConnectionEditor({
  map,
  connection,
}: {
  map: MindMap;
  connection: Connection;
}) {
  const { apply, endGroup } = useMapStore();
  const { select } = useEditor();
  const { deleteConnection } = useMapActions();
  const labelRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const t = labelRef.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight}px`;
  }, [connection.id, connection.label]);

  const from = map.nodes.find((n) => n.id === connection.from);
  const destinations = connection.to
    .map((id) => map.nodes.find((n) => n.id === id))
    .filter((n): n is NonNullable<typeof n> => !!n);
  const addable = map.nodes.filter(
    (n) => n.id !== connection.from && !connection.to.includes(n.id),
  );

  const stepButton = (
    id: string | undefined,
    title: string | undefined,
    className = "",
  ) => (
    <NeuButton
      variant="pill"
      className={`display block w-full rounded-2xl px-3 py-2 text-left text-2xl font-bold uppercase ${className}`}
      onClick={() => id && select({ type: "node", id })}
    >
      {title || "Untitled"}
    </NeuButton>
  );

  return (
    <div>
      <PanelHeader label="Connection" onClose={() => select(null)} />
      <div className="mt-2 space-y-2">
        {stepButton(from?.id, from?.title)}
        <div className="pl-4 font-mono text-sm text-accent">↓ leads to</div>
        {destinations.map((step) => (
          <div key={step.id} className="flex items-center gap-2">
            {stepButton(step.id, step.title, "flex-1")}
            {destinations.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  apply({
                    type: "removeConnectionTarget",
                    id: connection.id,
                    to: step.id,
                  })
                }
                className="shrink-0 rounded-full px-2 py-1 text-sm text-ink3 hover:text-danger"
                aria-label={`Remove ${step.title || "Untitled"} as a destination`}
              >
                ✕
              </button>
            )}
          </div>
        ))}
        {addable.length > 0 && (
          <div>
            <label htmlFor="add-destination" className="sr-only">
              Add another destination
            </label>
            <select
              id="add-destination"
              value=""
              onChange={(e) => {
                if (e.target.value)
                  apply({
                    type: "addConnectionTarget",
                    id: connection.id,
                    to: e.target.value,
                  });
              }}
              className="w-full rounded-2xl bg-transparent px-3 py-2.5 text-sm text-ink3 shadow-nm-in-sm outline-none focus:shadow-nm-in"
            >
              <option value="">+ Add destination…</option>
              {addable.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title || "Untitled"}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <Section title="Trigger">
        <label htmlFor="edge-label" className="sr-only">
          Connection label
        </label>
        <textarea
          id="edge-label"
          ref={labelRef}
          rows={1}
          value={connection.label}
          placeholder="e.g. they post the arm"
          onChange={(e) =>
            apply(
              {
                type: "updateConnection",
                id: connection.id,
                patch: { label: e.target.value },
              },
              { key: `label:${connection.id}` },
            )
          }
          onBlur={endGroup}
          className="w-full resize-none break-words rounded-2xl bg-transparent px-3 py-2.5 font-mono text-sm leading-relaxed shadow-nm-in-sm outline-none placeholder:text-ink3 focus:shadow-nm-in"
        />
        <p className="mt-2 text-xs text-ink3">
          What your partner does that sends you down this branch.
        </p>
      </Section>

      <div className="mt-8 flex flex-wrap gap-2">
        {connection.to.length === 1 && (
          <NeuButton
            variant="pill"
            className="px-4 py-2 text-sm"
            onClick={() =>
              apply({ type: "reverseConnection", id: connection.id })
            }
          >
            Reverse direction
          </NeuButton>
        )}
        <NeuButton
          variant="pill-muted"
          className="px-4 py-2 text-sm"
          onClick={() => deleteConnection(connection.id)}
        >
          Delete connection
        </NeuButton>
      </div>
    </div>
  );
}
