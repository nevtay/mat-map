import { useRef } from "react";
import { copyStep } from "@/lib/mapFactory";
import { anyStepVisible, screenToWorld } from "@/lib/viewport";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import { useToast } from "@/state/ToastContext";
import { useMediaQuery } from "./useMediaQuery";
import type { ViewportApi } from "./useViewport";
import type { Point, Size, Step } from "@/types";

/** How far a pasted step lands from the one before it. */
const OFFSET = 40;
/** Width the details panel and its margin take from the right of larger screens. */
const PANEL_SPACE = 396;

/**
 * Copy and paste for steps. The clipboard is the app's own, not the system's, and lasts until the page
 * is reloaded, so a step can be pasted into another map. Both return false when there's nothing to do.
 */
export function useStepClipboard(
  viewport: ViewportApi,
  sizeOf: (id: string) => Size,
) {
  const { map, apply } = useMapStore();
  const { selection, select } = useEditor();
  const toast = useToast();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const clipboard = useRef<Step | null>(null);

  const copy = () => {
    const step =
      selection?.type === "node"
        ? map?.nodes.find((n) => n.id === selection.id)
        : undefined;
    if (!step) return false;
    clipboard.current = step;
    toast("Step copied", { tone: "success" });
    return true;
  };

  const paste = () => {
    const source = clipboard.current;
    if (!source || !map) return false;
    const stage = viewport.stageRef.current;
    // Pasting selects the step, which opens the panel over the right of a larger screen.
    const width =
      (stage?.clientWidth || window.innerWidth) - (isPhone ? 0 : PANEL_SPACE);
    const height = stage?.clientHeight || window.innerHeight;

    // The first spot down and right of `from` without a step exactly on it, so undone pastes are refilled.
    const freeSpot = (from: Point, first: number) => {
      let { x, y } = { x: Math.round(from.x), y: Math.round(from.y) };
      x += first;
      y += first;
      while (map.nodes.some((n) => n.x === x && n.y === y)) {
        x += OFFSET;
        y += OFFSET;
      }
      return copyStep(source, x, y);
    };

    let step = freeSpot(source, OFFSET);
    const size = () => sizeOf(source.id);
    // Panned away, or on another map: put it where the user is looking instead.
    if (!anyStepVisible([step], size, viewport.vp, width, height)) {
      const centre = { x: width / 2, y: height / 2 };
      step = freeSpot(screenToWorld(viewport.vp, centre), 0);
    }
    apply({ type: "addStep", step });
    select({ type: "node", id: step.id });
    return true;
  };

  return { copy, paste };
}
