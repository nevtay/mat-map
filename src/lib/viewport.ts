import { MAX_ZOOM, MIN_ZOOM } from "@/config/constants";
import type { Bounds } from "./geometry";
import type { Point, Viewport } from "@/types";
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
