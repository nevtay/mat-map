import type { MindMap } from "@/types";

/** Incoming and outgoing connections for one step; clicking one selects it. */
export function ConnectionsList({
  map,
  stepId,
  onSelect,
}: {
  map: MindMap;
  stepId: string;
  onSelect: (edgeId: string) => void;
}) {
  const title = (id: string) =>
    map.nodes.find((n) => n.id === id)?.title || "Untitled";
  const rows = [
    ...map.edges
      .filter((e) => e.from === stepId)
      .flatMap((e) =>
        e.to.map((toId) => ({ e, toId, dir: "→", other: title(toId) })),
      ),
    ...map.edges
      .filter((e) => e.to.includes(stepId))
      .map((e) => ({ e, toId: stepId, dir: "←", other: title(e.from) })),
  ];
  if (!rows.length)
    return <p className="text-sm text-ink3">Not connected yet.</p>;
  return (
    <ul className="space-y-2">
      {rows.map(({ e, toId, dir, other }) => (
        <li key={`${e.id}:${toId}:${dir}`}>
          <button
            type="button"
            onClick={() => onSelect(e.id)}
            className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-sm shadow-nm-sm nm-press"
          >
            <span
              className="font-mono text-xs text-ink3"
              aria-label={dir === "→" ? "leads to" : "comes from"}
            >
              {dir}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">{other}</span>
            {e.label && (
              <span
                className="truncate font-mono text-xs text-ink3"
                title={e.label}
              >
                {e.label}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
