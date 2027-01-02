import { useCallback, useEffect, useRef, useState } from "react";
import { GRID_SIZE, MAX_ZOOM, MIN_ZOOM } from "@/config/constants";
import { borderPoint } from "@/lib/geometry";
import { clamp } from "@/lib/math";
import { screenToWorld } from "@/lib/viewport";
import type { NodeSizes } from "@/hooks/useNodeSizes";
import type { ViewportApi } from "@/hooks/useViewport";
import { useCenterOnRestore } from "@/hooks/useCenterOnRestore";
import { useMapActions } from "@/hooks/useMapActions";
import { useRevealSelection } from "@/hooks/useRevealSelection";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import type { Point, Viewport } from "@/types";
import { BackToSteps } from "./BackToSteps";
import { ConnectionLayer } from "./ConnectionLayer";
import { EmptyState } from "./EmptyState";
import { LinkHint } from "./LinkHint";
import { StepCard } from "./StepCard";

/** Where a one-pointer gesture began, on screen, and where the view was then. */
interface Start {
  sx: number;
  sy: number;
  moved: boolean;
  vx: number;
  vy: number;
}

type Gesture =
  | (Start & { type: "pan" })
  | (Start & { type: "node"; id: string; x0: number; y0: number })
  | (Start & { type: "edge"; id: string })
  | (Start & {
      type: "elabel";
      connectionId: string;
      to: string;
      x0: number;
      y0: number;
    })
  | (Start & { type: "link"; from: string })
  | { type: "pinch"; d0: number; vp0: Viewport; cx: number; cy: number };

/** Anything on the canvas that a double-click must not turn into a new step. */
const ITEM_SELECTOR =
  "[data-node], [data-handle], [data-edge], [data-elabel], [data-overlay]";

interface Props {
  viewport: ViewportApi;
  sizes: NodeSizes;
  onAddFirst: () => void;
}

/** The pannable, zoomable mat: steps, connections and every pointer gesture on them. */
export function MindMapCanvas({ viewport, sizes, onAddFirst }: Props) {
  const { map, apply, checkpoint, viewOnly } = useMapStore();
  const { selection, select, linkFrom, setLinkFrom } = useEditor();
  const { addStepAt, connect } = useMapActions();
  const { vp, setVp, stageRef, persistSoon, stopGlide } = viewport;
  const noteTap = useRevealSelection(viewport, sizes.sizeOf);
  useCenterOnRestore(viewport, sizes.sizeOf);
  // Lowest point of the connection under the pointer, noted on press.
  const edgeBottom = useRef(0);

  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const local = useCallback(
    (clientX: number, clientY: number): Point => {
      const r = stageRef.current!.getBoundingClientRect();
      return { x: clientX - r.left, y: clientY - r.top };
    },
    [stageRef],
  );
  const toWorld = (clientX: number, clientY: number) =>
    screenToWorld(vp, local(clientX, clientY));

  // Text selection is only blocked while a pointer is down (see `.mm-stage[data-gesture]`), so dragging never selects text.
  const setGesturing = (on: boolean) => {
    const el = stageRef.current;
    if (!el) return;
    if (on) el.dataset.gesture = "true";
    else delete el.dataset.gesture;
  };

  // Pointer capture makes the browser fire dblclick on the stage itself, so e.target can't tell us what was hit.
  const pressedOnItem = useRef(false);

  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    pressedOnItem.current = !!target.closest(ITEM_SELECTOR);
    // The canvas blocks selection, so the browser won't collapse an existing one (e.g. from Select All) on click; do it here.
    window.getSelection()?.removeAllRanges();
    stopGlide();
    if (target.closest("[data-overlay]")) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setGesturing(true);

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = {
        type: "pinch",
        d0: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        vp0: vp,
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
      };
      return;
    }
    const start = {
      sx: e.clientX,
      sy: e.clientY,
      moved: false,
      vx: vp.x,
      vy: vp.y,
    };
    const handle = target.closest<HTMLElement>("[data-handle]");
    const node = target.closest<HTMLElement>("[data-node]");
    const label = target.closest<HTMLElement>("[data-elabel]");
    const edge = target.closest<Element>("[data-edge]");
    // A label has its own box; on a bare line, the tapped point will do.
    edgeBottom.current = local(
      e.clientX,
      label ? label.getBoundingClientRect().bottom : e.clientY,
    ).y;
    if (handle)
      gesture.current = {
        ...start,
        type: "link",
        from: handle.dataset.handle!,
      };
    else if (node) {
      const step = map?.nodes.find((n) => n.id === node.dataset.node);
      if (step)
        gesture.current = {
          ...start,
          type: "node",
          id: step.id,
          x0: step.x,
          y0: step.y,
        };
    } else if (label)
      gesture.current = {
        ...start,
        type: "elabel",
        connectionId: label.dataset.elabel!,
        to: label.dataset.eto!,
        x0: parseFloat(label.style.left) || 0,
        y0: parseFloat(label.style.top) || 0,
      };
    else if (edge)
      gesture.current = {
        ...start,
        type: "edge",
        id: edge.getAttribute("data-edge")!,
      };
    else gesture.current = { ...start, type: "pan" };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;

    if (g.type === "pinch") {
      if (pointers.current.size < 2) return;
      const [a, b] = [...pointers.current.values()];
      const k = clamp(
        (g.vp0.k * Math.hypot(a.x - b.x, a.y - b.y)) / g.d0,
        MIN_ZOOM,
        MAX_ZOOM,
      );
      const c = local(g.cx, g.cy);
      const m = local((a.x + b.x) / 2, (a.y + b.y) / 2);
      setVp({
        x: m.x - (c.x - g.vp0.x) * (k / g.vp0.k),
        y: m.y - (c.y - g.vp0.y) * (k / g.vp0.k),
        k,
      });
      return;
    }

    const dx = e.clientX - g.sx;
    const dy = e.clientY - g.sy;
    if (!g.moved && Math.hypot(dx, dy) < 4) return;
    const firstMove = !g.moved;
    g.moved = true;

    // In view mode nothing can be dragged, so a drag that starts on an item pans the mat.
    if (g.type === "pan" || viewOnly)
      setVp({ x: g.vx + dx, y: g.vy + dy, k: vp.k });
    else if (g.type === "node") {
      if (firstMove) {
        checkpoint();
        setDraggingId(g.id);
      }
      apply(
        {
          type: "moveStep",
          id: g.id,
          x: g.x0 + dx / vp.k,
          y: g.y0 + dy / vp.k,
        },
        "skip",
      );
    } else if (g.type === "elabel") {
      if (firstMove) checkpoint();
      apply(
        {
          type: "setConnectionWaypoint",
          id: g.connectionId,
          to: g.to,
          point: { x: g.x0 + dx / vp.k, y: g.y0 + dy / vp.k },
        },
        "skip",
      );
    } else if (g.type === "link") {
      const from = map?.nodes.find((n) => n.id === g.from);
      if (!from) return;
      const p = toWorld(e.clientX, e.clientY);
      const s = borderPoint(from, sizes.sizeOf(from.id), p);
      setPreview(`M${s.x},${s.y} L${p.x},${p.y}`);
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setGesturing(false);
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") {
      if (pointers.current.size === 0) {
        gesture.current = null;
        persistSoon();
      }
      return;
    }
    gesture.current = null;

    if (viewOnly && g.moved) {
      persistSoon();
      return;
    }
    if (g.type === "pan") {
      if (g.moved) persistSoon();
      else if (linkFrom) setLinkFrom(null);
      else if (selection) select(null);
    } else if (g.type === "node") {
      setDraggingId(null);
      if (g.moved) return;
      if (linkFrom) {
        if (linkFrom === g.id) setLinkFrom(null);
        else connect(linkFrom, g.id);
      } else select({ type: "node", id: g.id });
    } else if (g.type === "edge") {
      if (!g.moved) {
        noteTap(g.id, edgeBottom.current);
        select({ type: "edge", id: g.id });
      }
    } else if (g.type === "elabel") {
      if (!g.moved) {
        noteTap(g.connectionId, edgeBottom.current);
        select({ type: "edge", id: g.connectionId });
      }
    } else if (g.type === "link") {
      setPreview(null);
      const hit = document
        .elementFromPoint?.(e.clientX, e.clientY)
        ?.closest<HTMLElement>("[data-node]");
      if (hit && hit.dataset.node !== g.from)
        connect(g.from, hit.dataset.node!);
      else if (!g.moved) setLinkFrom(g.from);
    }
  };

  const onPointerCancel = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setGesturing(false);
    gesture.current = null;
    setPreview(null);
    setDraggingId(null);
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    if (
      viewOnly ||
      pressedOnItem.current ||
      (e.target as HTMLElement).closest(ITEM_SELECTOR)
    )
      return;
    const p = toWorld(e.clientX, e.clientY);
    addStepAt(p.x, p.y);
  };

  // Wheel needs a non-passive listener to stop the page from zooming.
  const vpRef = useRef(vp);
  vpRef.current = vp;
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cur = vpRef.current;
      const zoom =
        e.ctrlKey || e.metaKey || (Math.abs(e.deltaY) > 40 && !e.deltaX);
      if (zoom) {
        const at = local(e.clientX, e.clientY);
        const k = clamp(
          cur.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)),
          MIN_ZOOM,
          MAX_ZOOM,
        );
        setVp({
          x: at.x - (at.x - cur.x) * (k / cur.k),
          y: at.y - (at.y - cur.y) * (k / cur.k),
          k,
        });
      } else setVp({ x: cur.x - e.deltaX, y: cur.y - e.deltaY, k: cur.k });
      persistSoon();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [stageRef, local, setVp, persistSoon]);

  const selectedNode = selection?.type === "node" ? selection.id : null;
  const selectedEdge = selection?.type === "edge" ? selection.id : null;

  return (
    <main
      ref={stageRef}
      className="mm-stage absolute inset-0 overflow-hidden"
      aria-label="Mind map canvas"
      data-testid="canvas"
      data-view={viewOnly || undefined}
      style={{
        backgroundSize: `${GRID_SIZE * vp.k}px ${GRID_SIZE * vp.k}px`,
        backgroundPosition: `${vp.x}px ${vp.y}px`,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onDragStart={(e) => e.preventDefault()}
      onDoubleClick={onDoubleClick}
    >
      <div
        className="mm-layer"
        style={{ transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.k})` }}
      >
        {map && (
          <ConnectionLayer
            map={map}
            sizeOf={sizes.sizeOf}
            selectedId={selectedEdge}
            previewPath={preview}
          />
        )}
        {map?.nodes.map((n) => (
          <StepCard
            key={n.id}
            step={n}
            selected={n.id === selectedNode}
            linkTarget={!!linkFrom && linkFrom !== n.id}
            dragging={n.id === draggingId}
            onMeasure={sizes.report}
            onOpen={(id) => select({ type: "node", id })}
          />
        ))}
      </div>
      {map && !map.nodes.length && (
        <EmptyState onAdd={onAddFirst} viewOnly={viewOnly} />
      )}
      <BackToSteps viewport={viewport} sizeOf={sizes.sizeOf} />
      {linkFrom && <LinkHint onCancel={() => setLinkFrom(null)} />}
    </main>
  );
}
