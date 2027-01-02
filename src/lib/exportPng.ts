import { getCategory } from "@/config/categories";
import type { MindMap, Size } from "@/types";
import { cssVar, resolveColor } from "./cssVar";
import { edgeGeometry, mapBounds } from "./geometry";

interface Palette {
  base: string;
  hi: string;
  lo: string;
  ink: string;
  ink2: string;
  ink3: string;
  edge: string;
}

const readPalette = (): Palette => ({
  base: cssVar("--base"),
  hi: cssVar("--hi"),
  lo: cssVar("--lo"),
  ink: cssVar("--ink"),
  ink2: cssVar("--ink-2"),
  ink3: cssVar("--ink-3"),
  edge: cssVar("--edge"),
});

/** Browsers refuse canvases past some size (iOS Safari: about 16.7 million pixels), so stay under this. */
const MAX_CANVAS_PIXELS = 16_000_000;
const MAX_CANVAS_SIDE = 16_384;
/** Below this the image would be too blurry to read, so we give up instead. */
const MIN_EXPORT_SCALE = 0.5;

export class ExportTooLargeError extends Error {
  constructor() {
    super(
      "This map spreads too far to export as one image. Move some steps closer together or split it into smaller maps.",
    );
  }
}

/**
 * The sharpest scale (up to `preferred`) at which a width × height map still fits the canvas limits.
 * Null when even the minimum scale doesn't fit.
 */
export function exportScale(
  width: number,
  height: number,
  preferred = 2,
): number | null {
  const fit = Math.min(
    preferred,
    Math.sqrt(MAX_CANVAS_PIXELS / (width * height)),
    MAX_CANVAS_SIDE / Math.max(width, height),
  );
  return fit >= MIN_EXPORT_SCALE ? fit : null;
}

/**
 * Draw the map straight onto a canvas (no DOM screenshot), in the current theme, at up to `preferredScale`
 * (lowered for very large maps; see exportScale).
 * Resolves null for an empty map. Throws ExportTooLargeError when the map is too big for any readable image.
 */
export async function renderMapToPng(
  map: MindMap,
  sizeOf: (id: string) => Size,
  preferredScale = 2,
): Promise<Blob | null> {
  const nodeBounds = mapBounds(map.nodes, sizeOf);
  if (!nodeBounds) return null;
  await document.fonts?.ready;

  const C = readPalette();
  const pad = 72;
  const head = 64;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const byId = new Map(map.nodes.map((n) => [n.id, n]));

  const geoms = map.edges.flatMap((e) => {
    const a = byId.get(e.from);
    if (!a) return [];
    return e.to.flatMap((toId) => {
      const b = byId.get(toId);
      return b
        ? [
            {
              e,
              g: edgeGeometry(
                a,
                sizeOf(a.id),
                b,
                sizeOf(b.id),
                e.waypoints?.[toId],
              ),
            },
          ]
        : [];
    });
  });

  // Grow the node bounds to fully contain every curve (a cubic Bezier always lies within the
  // convex hull of its four control points) and every trigger-label chip. Without this, a
  // dragged waypoint or a long label near the top/edge of the map could bleed into the title
  // or get clipped at the canvas edge.
  let { x0, y0, x1, y1 } = nodeBounds;
  ctx.font = '400 11px "IBM Plex Mono", monospace';
  for (const { e, g } of geoms) {
    for (const p of [g.p1, g.c1, g.c2, g.p2]) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
    if (e.label) {
      const half = ctx.measureText(e.label).width / 2 + 10;
      x0 = Math.min(x0, g.mid.x - half);
      x1 = Math.max(x1, g.mid.x + half);
      y0 = Math.min(y0, g.mid.y - 12);
      y1 = Math.max(y1, g.mid.y + 12);
    }
  }

  const W = Math.ceil(x1 - x0 + pad * 2);
  const H = Math.ceil(y1 - y0 + pad * 2 + head);
  const scale = exportScale(W, H, preferredScale);
  if (scale === null) throw new ExportTooLargeError();
  canvas.width = Math.floor(W * scale);
  canvas.height = Math.floor(H * scale);
  ctx.scale(scale, scale);
  const ox = pad - x0;
  const oy = pad + head - y0;

  ctx.fillStyle = C.base;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.ink;
  ctx.font = '800 44px "Big Shoulders Display", Impact, sans-serif';
  ctx.fillText((map.name || "Untitled map").toUpperCase(), pad, 50);

  const softBox = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.fillStyle = C.base;
    ctx.shadowBlur = 16;
    for (const [color, off] of [
      [C.lo, 7],
      [C.hi, -7],
    ] as const) {
      ctx.shadowColor = color;
      ctx.shadowOffsetX = off;
      ctx.shadowOffsetY = off;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
    }
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  };

  for (const { g } of geoms) {
    ctx.strokeStyle = C.edge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.p1.x + ox, g.p1.y + oy);
    ctx.bezierCurveTo(
      g.c1.x + ox,
      g.c1.y + oy,
      g.c2.x + ox,
      g.c2.y + oy,
      g.p2.x + ox,
      g.p2.y + oy,
    );
    ctx.stroke();
    const ang = Math.atan2(g.p2.y - g.c2.y, g.p2.x - g.c2.x);
    ctx.fillStyle = C.edge;
    ctx.beginPath();
    ctx.moveTo(g.p2.x + ox, g.p2.y + oy);
    ctx.lineTo(
      g.p2.x + ox - 11 * Math.cos(ang - 0.45),
      g.p2.y + oy - 11 * Math.sin(ang - 0.45),
    );
    ctx.lineTo(
      g.p2.x + ox - 11 * Math.cos(ang + 0.45),
      g.p2.y + oy - 11 * Math.sin(ang + 0.45),
    );
    ctx.closePath();
    ctx.fill();
  }

  ctx.font = '400 11px "IBM Plex Mono", monospace';
  for (const { e, g } of geoms) {
    if (!e.label) continue;
    const tw = ctx.measureText(e.label).width;
    softBox(g.mid.x + ox - tw / 2 - 10, g.mid.y + oy - 12, tw + 20, 24, 12);
    ctx.fillStyle = C.ink2;
    ctx.textBaseline = "middle";
    ctx.fillText(e.label, g.mid.x + ox - tw / 2, g.mid.y + oy + 1);
    ctx.textBaseline = "alphabetic";
  }

  for (const n of map.nodes) {
    const s = sizeOf(n.id);
    const x = n.x - s.w / 2 + ox;
    const y = n.y - s.h / 2 + oy;
    const cat = getCategory(n.category);
    softBox(x, y, s.w, s.h, 22);
    ctx.fillStyle = resolveColor(cat.color);
    ctx.beginPath();
    ctx.arc(x + 20, y + 21, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.ink3;
    ctx.font = '500 9.5px "IBM Plex Mono", monospace';
    ctx.fillText(cat.name.toUpperCase(), x + 30, y + 24.5);
    ctx.fillStyle = C.ink;
    ctx.font = '700 22px "Big Shoulders Display", Impact, sans-serif';
    for (const [i, line] of wrapText(
      (n.title || "Untitled").toUpperCase(),
      s.w - 32,
      (t) => ctx.measureText(t).width,
    ).entries()) {
      ctx.fillText(line, x + 16, y + 50 + i * 23);
    }
  }

  return new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png"),
  );
}

/** Greedy word wrap. */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (t: string) => number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const test = line ? `${line} ${word}` : word;
    if (line && measure(test) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
