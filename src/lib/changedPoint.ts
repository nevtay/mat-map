import { edgeGeometry, mapBounds } from "./geometry";
import type { Connection, MindMap, Point, Size, Step } from "@/types";

/** Where a connection's curves to `targets` are (their midpoints), if the map has them. */
function midpoints(
  map: MindMap,
  edge: Connection,
  targets: string[],
  sizeOf: (id: string) => Size,
): Point[] {
  const step = (id: string) => map.nodes.find((n) => n.id === id);
  const from = step(edge.from);
  return targets.flatMap((id) => {
    const to = step(id);
    if (!from || !to || !edge.to.includes(id)) return [];
    const wp = edge.waypoints?.[id];
    return [edgeGeometry(from, sizeOf(from.id), to, sizeOf(to.id), wp).mid];
  });
}

const centre = (points: Point[]): Point | null => {
  if (!points.length) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
};

/** Items that differ between two versions of a list, as [old, new] pairs. Reducers keep unchanged objects. */
function changes<T extends { id: string }>(before: T[], after: T[]) {
  const old = new Map(before.map((x) => [x.id, x]));
  const now = new Map(after.map((x) => [x.id, x]));
  return [...new Set([...old.keys(), ...now.keys()])]
    .filter((id) => old.get(id) !== now.get(id))
    .map((id) => [old.get(id), now.get(id)] as const);
}

/**
 * The spot (world coordinates) where two versions of a map differ: the changed steps, or failing that
 * the changed connections. Something that was removed counts where it used to be.
 * Null when neither changed, e.g. only the map's name.
 */
export function changedPoint(
  before: MindMap,
  after: MindMap,
  sizeOf: (id: string) => Size,
): Point | null {
  const steps = changes(before.nodes, after.nodes).map(
    ([old, now]) => (now ?? old) as Step,
  );
  const bounds = mapBounds(steps, sizeOf);
  if (bounds)
    return {
      x: (bounds.x0 + bounds.x1) / 2,
      y: (bounds.y0 + bounds.y1) / 2,
    };

  return centre(
    changes(before.edges, after.edges).flatMap(([old, now]) => {
      // Destinations that were added, removed or bent; if none (e.g. a new trigger), all of them.
      const all = [...new Set([...(old?.to ?? []), ...(now?.to ?? [])])];
      const moved = all.filter(
        (id) =>
          !old?.to.includes(id) ||
          !now?.to.includes(id) ||
          old.waypoints?.[id] !== now.waypoints?.[id],
      );
      const targets = moved.length ? moved : all;
      return targets.flatMap((id) =>
        now?.to.includes(id)
          ? midpoints(after, now, [id], sizeOf)
          : midpoints(before, old!, [id], sizeOf),
      );
    }),
  );
}
