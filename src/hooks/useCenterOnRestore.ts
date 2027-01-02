import { useEffect } from "react";
import { changedPoint } from "@/lib/changedPoint";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import { useMediaQuery } from "./useMediaQuery";
import type { ViewportApi } from "./useViewport";
import type { MindMap, Selection, Size } from "@/types";

const has = (map: MindMap, s: NonNullable<Selection>) =>
  (s.type === "node" ? map.nodes : map.edges).some((x) => x.id === s.id);

/** After undo or redo, centres the mat on whatever changed, without opening the details panel. */
export function useCenterOnRestore(
  viewport: ViewportApi,
  sizeOf: (id: string) => Size,
) {
  const { restored } = useMapStore();
  const { selection, select, linkFrom } = useEditor();
  const isPhone = useMediaQuery("(max-width: 767px)");

  useEffect(() => {
    const stage = viewport.stageRef.current;
    if (!restored || !stage) return;
    const { before, after } = restored;

    // A selected item that this removes or brings back would reopen the panel later, so let it go.
    const stays =
      !!selection && has(before, selection) && has(after, selection);
    if (selection && !stays) select(null);

    const point = changedPoint(before, after, sizeOf);
    if (!point) return;
    let width = stage.clientWidth || window.innerWidth;
    let height = stage.clientHeight || window.innerHeight;
    // If the panel is staying open, centre in the part of the mat it leaves uncovered.
    const panel = document.querySelector<HTMLElement>("[data-details]");
    if (stays && !linkFrom && panel) {
      if (isPhone) height -= panel.offsetHeight;
      else width = panel.offsetLeft || width;
    }
    const { vp } = viewport;
    viewport.glideTo({
      x: width / 2 - point.x * vp.k,
      y: height / 2 - point.y * vp.k,
      k: vp.k,
    });
    // Only a new undo or redo should move the mat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored]);
}
