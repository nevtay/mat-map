import type { Point, Size, Step } from "@/types";

/** Gap between a card's edge and where a connection line starts or ends. */
const EDGE_GAP = 8;

/** Point on the (padded) border of a step card, in the direction of `toward`. */
export function borderPoint(node: Point, size: Size, toward: Point): Point {
  const dx = toward.x - node.x;
  const dy = toward.y - node.y;
  if (!dx && !dy) return { x: node.x, y: node.y };
  const hw = size.w / 2 + EDGE_GAP;
  const hh = size.h / 2 + EDGE_GAP;
  const t = Math.min(
    dx ? hw / Math.abs(dx) : Infinity,
    dy ? hh / Math.abs(dy) : Infinity,
  );
  return { x: node.x + dx * t, y: node.y + dy * t };
}

export interface EdgeGeometry {
  p1: Point;
  c1: Point;
  c2: Point;
  p2: Point;
  mid: Point;
  /** SVG path data */
  d: string;
}

/** Cubic curve between two cards, bending along the dominant axis, or through a custom waypoint. */
export function edgeGeometry(
  a: Point,
  aSize: Size,
  b: Point,
  bSize: Size,
  waypoint?: Point,
): EdgeGeometry {
  if (waypoint) {
    const p1 = borderPoint(a, aSize, waypoint);
    const p2 = borderPoint(b, bSize, waypoint);
    // Control point of the quadratic curve through p1 → waypoint → p2 at t = 0.5, degree-elevated to a cubic.
    const q = {
      x: 2 * waypoint.x - (p1.x + p2.x) / 2,
      y: 2 * waypoint.y - (p1.y + p2.y) / 2,
    };
    const c1 = {
      x: p1.x + (2 / 3) * (q.x - p1.x),
      y: p1.y + (2 / 3) * (q.y - p1.y),
    };
    const c2 = {
      x: p2.x + (2 / 3) * (q.x - p2.x),
      y: p2.y + (2 / 3) * (q.y - p2.y),
    };
    return {
      p1,
      c1,
      c2,
      p2,
      mid: waypoint,
      d: `M${p1.x},${p1.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`,
    };
  }
  const p1 = borderPoint(a, aSize, b);
  const p2 = borderPoint(b, bSize, a);
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const horizontal = Math.abs(dx) > Math.abs(dy);
  const pull = (horizontal ? Math.abs(dx) : Math.abs(dy)) * 0.4;
  const c1 = horizontal
    ? { x: p1.x + Math.sign(dx) * pull, y: p1.y }
    : { x: p1.x, y: p1.y + Math.sign(dy) * pull };
  const c2 = horizontal
    ? { x: p2.x - Math.sign(dx) * pull, y: p2.y }
    : { x: p2.x, y: p2.y - Math.sign(dy) * pull };
  // Point on the cubic at t = 0.5
  const mid = {
    x: (p1.x + 3 * c1.x + 3 * c2.x + p2.x) / 8,
    y: (p1.y + 3 * c1.y + 3 * c2.y + p2.y) / 8,
  };
  return {
    p1,
    c1,
    c2,
    p2,
    mid,
    d: `M${p1.x},${p1.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`,
  };
}

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Bounding box around every step card, or null for an empty map. */
export function mapBounds(
  nodes: Step[],
  sizeOf: (id: string) => Size,
): Bounds | null {
  if (!nodes.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const n of nodes) {
    const s = sizeOf(n.id);
    x0 = Math.min(x0, n.x - s.w / 2);
    y0 = Math.min(y0, n.y - s.h / 2);
    x1 = Math.max(x1, n.x + s.w / 2);
    y1 = Math.max(y1, n.y + s.h / 2);
  }
  return { x0, y0, x1, y1 };
}
