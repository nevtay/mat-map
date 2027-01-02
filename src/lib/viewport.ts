import { MAX_ZOOM, MIN_ZOOM } from "@/config/constants";
import { mapBounds, type Bounds } from "./geometry";
import type { Point, Size, Step, Viewport } from "@/types";
import { clamp } from "./math";

/** Zoom to `k`, keeping the screen point `at` fixed. */
export function zoomAround(vp: Viewport, k: number, at: Point): Viewport {
  const next = clamp(k, MIN_ZOOM, MAX_ZOOM);
  const ratio = next / vp.k;
  return {
    x: at.x - (at.x - vp.x) * ratio,
    y: at.y - (at.y - vp.y) * ratio,
    k: next,
  };
}

export function screenToWorld(vp: Viewport, p: Point): Point {
  return { x: (p.x - vp.x) / vp.k, y: (p.y - vp.y) / vp.k };
}

/** Height of the strip the top bar covers. */
const TOP_BAR = 80;

/** True when part of at least one step card is on a screen of `width` x `height`, below the top bar. */
export function anyStepVisible(
  nodes: Step[],
  sizeOf: (id: string) => Size,
  vp: Viewport,
  width: number,
  height: number,
): boolean {
  return nodes.some((n) => {
    const { w, h } = sizeOf(n.id);
    const x = vp.x + n.x * vp.k;
    const y = vp.y + n.y * vp.k;
    const halfW = (w / 2) * vp.k;
    const halfH = (h / 2) * vp.k;
    return (
      x + halfW > 0 &&
      x - halfW < width &&
      y + halfH > TOP_BAR &&
      y - halfH < height
    );
  });
}

/**
 * Where to go when no step is on screen: fit the whole map, or, if it is too spread out for that to
 * show anything even at the smallest zoom, centre the step nearest to where the user is now.
 */
export function backToSteps(
  nodes: Step[],
  sizeOf: (id: string) => Size,
  vp: Viewport,
  width: number,
  height: number,
): Viewport {
  const fitted = fitViewport(mapBounds(nodes, sizeOf), width, height);
  if (!nodes.length || anyStepVisible(nodes, sizeOf, fitted, width, height))
    return fitted;
  const here = screenToWorld(vp, { x: width / 2, y: height / 2 });
  const distance = (n: Step) => Math.hypot(n.x - here.x, n.y - here.y);
  const nearest = nodes.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  return {
    x: width / 2 - nearest.x * vp.k,
    y: height / 2 - nearest.y * vp.k,
    k: vp.k,
  };
}

/** Viewport that fits `bounds` inside a screen of `width` x `height`, leaving room for the top bar. */
export function fitViewport(
  bounds: Bounds | null,
  width: number,
  height: number,
): Viewport {
  if (!bounds) return { x: width / 2, y: height / 2, k: 1 };
  const top = 100;
  const pad = 48;
  const w = Math.max(1, width - pad * 2);
  const h = Math.max(1, height - top - pad - 70);
  const k = clamp(
    Math.min(
      w / (bounds.x1 - bounds.x0 || 1),
      h / (bounds.y1 - bounds.y0 || 1),
      1.2,
    ),
    MIN_ZOOM,
    MAX_ZOOM,
  );
  return {
    x: width / 2 - ((bounds.x0 + bounds.x1) / 2) * k,
    y: top + h / 2 + 10 - ((bounds.y0 + bounds.y1) / 2) * k,
    k,
  };
}
