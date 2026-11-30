import type { Point } from '@/types';

export const LAYOUT_COL = 340;
export const LAYOUT_ROW = 200;

interface LayoutStep {
  id: string;
  x?: number;
  y?: number;
}

/**
 * Positions for steps without coordinates: one column per depth from the start
 * steps (no incoming connections), stacked and centred on y = 0. Steps that
 * already have x and y keep them and are not returned.
 */
export function layoutSteps(steps: LayoutStep[], edges: Array<{ from: string; to: string[] }>): Map<string, Point> {
  const out = new Map<string, Point>();
  const missing = steps.filter((s) => typeof s.x !== 'number' || typeof s.y !== 'number');
  if (!missing.length) return out;

  const ids = steps.map((s) => s.id);
  const children = new Map<string, string[]>(ids.map((id) => [id, []]));
  const incoming = new Set<string>();
  for (const e of edges) {
    for (const t of e.to) {
      if (!children.has(e.from) || !children.has(t)) continue;
      children.get(e.from)!.push(t);
      incoming.add(t);
    }
  }

  const depth = new Map<string, number>();
  const walk = (root: string) => {
    if (depth.has(root)) return;
    depth.set(root, 0);
    const queue = [root];
    while (queue.length) {
      const id = queue.shift()!;
      for (const c of children.get(id)!) {
        if (depth.has(c)) continue;
        depth.set(c, depth.get(id)! + 1);
        queue.push(c);
      }
    }
  };
  ids.filter((id) => !incoming.has(id)).forEach(walk);
  // Cycles and islands with no start step: begin from the first unplaced step.
  ids.forEach(walk);

  const columns = new Map<number, string[]>();
  for (const s of missing) {
    const d = depth.get(s.id)!;
    columns.set(d, [...(columns.get(d) ?? []), s.id]);
  }
  for (const [d, col] of columns) {
    col.forEach((id, i) => out.set(id, { x: d * LAYOUT_COL, y: (i - (col.length - 1) / 2) * LAYOUT_ROW }));
  }
  return out;
}
