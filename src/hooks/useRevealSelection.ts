import { useEffect, useRef } from "react";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import { useMediaQuery } from "./useMediaQuery";
import type { ViewportApi } from "./useViewport";
import type { Size } from "@/types";

/** Space left between the selected item and the top of the details sheet. */
const GAP = 30;

/**
 * Phones: the details sheet covers the lower part of the mat, so when it would hide the selected
 * step or connection, slide the mat up until the item sits just above it.
 *
 * Returns a function to note where a connection was tapped (its lowest point, in stage pixels),
 * since a connection has no single position of its own.
 */
export function useRevealSelection(
  viewport: ViewportApi,
  sizeOf: (id: string) => Size,
) {
  const { map } = useMapStore();
  const { selection, linkFrom } = useEditor();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const tapped = useRef<{ id: string; bottom: number } | null>(null);

  // Only a new selection moves the mat, not later edits to the map, drags or pans.
  useEffect(() => {
    const stage = viewport.stageRef.current;
    const sheet = document.querySelector<HTMLElement>("[data-details]");
    if (!isPhone || !selection || linkFrom || !stage || !sheet) return;

    const { vp } = viewport;
    let bottom: number;
    if (selection.type === "node") {
      const step = map?.nodes.find((n) => n.id === selection.id);
      if (!step) return;
      bottom = vp.y + (step.y + sizeOf(step.id).h / 2) * vp.k;
    } else {
      if (tapped.current?.id !== selection.id) return;
      bottom = tapped.current.bottom;
    }

    // `offsetHeight` ignores the slide-in transform, so this is where the sheet will end up.
    const sheetTop =
      (stage.clientHeight || window.innerHeight) - sheet.offsetHeight;
    const lift = bottom - (sheetTop - GAP);
    if (lift > 0) viewport.glideTo({ ...vp, y: vp.y - lift });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, linkFrom, isPhone]);

  return (id: string, bottom: number) => {
    tapped.current = { id, bottom };
  };
}
