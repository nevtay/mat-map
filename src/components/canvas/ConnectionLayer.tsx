import { edgeGeometry } from "@/lib/geometry";
import type { MindMap, Size } from "@/types";

interface Props {
  map: MindMap;
  sizeOf: (id: string) => Size;
  selectedId: string | null;
  /** Dashed preview line while dragging out a new connection */
  previewPath: string | null;
}

/** Connection curves (SVG) and their trigger labels, in map coordinates. */
export function ConnectionLayer({
  map,
  sizeOf,
  selectedId,
  previewPath,
}: Props) {
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const items = map.edges.flatMap((e) => {
    const a = byId.get(e.from);
    if (!a) return [];
    return e.to.flatMap((toId) => {
      const b = byId.get(toId);
      return b
        ? [
            {
              e,
              toId,
              g: edgeGeometry(
                a,
                sizeOf(a.id),
                b,
                sizeOf(b.id),
                e.waypoints?.[toId],
              ),
              sel: e.id === selectedId,
            },
          ]
        : [];
    });
  });

  return (
    <>
      <svg className="mm-edges" aria-hidden="true">
        <defs>
          {["arrow", "arrow-sel"].map((id) => (
            <marker
              key={id}
              id={id}
              className={id}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" />
            </marker>
          ))}
        </defs>
        {items.map(({ e, toId, g, sel }) => (
          <g key={`${e.id}:${toId}`}>
            <path
              className={`e${sel ? " sel" : ""}`}
              d={g.d}
              markerEnd={`url(#${sel ? "arrow-sel" : "arrow"})`}
            />
            <path className="hit" data-edge={e.id} d={g.d} />
          </g>
        ))}
        {previewPath && <path className="tmp" d={previewPath} />}
      </svg>
      <div>
        {items.map(({ e, toId, g, sel }) =>
          e.label ? (
            <div
              key={`${e.id}:${toId}`}
              data-elabel={e.id}
              data-eto={toId}
              title={e.label}
              className={`mm-elabel rounded-full bg-base px-2.5 py-1 font-mono text-[11px] shadow-nm-sm ${sel ? "text-accent" : "text-ink2"}`}
              style={{ left: g.mid.x, top: g.mid.y }}
            >
              {e.label}
            </div>
          ) : (
            <span
              key={`${e.id}:${toId}`}
              data-elabel={e.id}
              data-eto={toId}
              title="Drag to bend"
              aria-hidden="true"
              className={`mm-ewaypoint${sel ? " sel" : ""}`}
              style={{ left: g.mid.x, top: g.mid.y }}
            />
          ),
        )}
      </div>
    </>
  );
}
