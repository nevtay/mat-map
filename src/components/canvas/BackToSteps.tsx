import { useEffect, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { ViewportApi } from "@/hooks/useViewport";
import { anyStepVisible, backToSteps } from "@/lib/viewport";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import type { Size } from "@/types";

/** Width the details panel and its margin take from the right of larger screens. */
const PANEL_SPACE = 396;

/** Offered only when the user has panned or zoomed to where no step is on screen. */
export function BackToSteps({
  viewport,
  sizeOf,
}: {
  viewport: ViewportApi;
  sizeOf: (id: string) => Size;
}) {
  const { map } = useMapStore();
  const { selection, linkFrom } = useEditor();
  const isPhone = useMediaQuery("(max-width: 767px)");
  // The screen size is read while rendering, so render again when it changes.
  const [, setResizes] = useState(0);
  useEffect(() => {
    const onResize = () => setResizes((n) => n + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const panelOpen =
    !!selection &&
    !linkFrom &&
    !!(selection.type === "node" ? map?.nodes : map?.edges)?.some(
      (x) => x.id === selection.id,
    );
  const stage = viewport.stageRef.current;
  // On phones, fitting would put steps behind the details sheet, so wait until it closes.
  if (!map?.nodes.length || !stage || (isPhone && panelOpen)) return null;

  const covered = panelOpen ? PANEL_SPACE : 0;
  const width = (stage.clientWidth || window.innerWidth) - covered;
  const height = stage.clientHeight || window.innerHeight;
  if (anyStepVisible(map.nodes, sizeOf, viewport.vp, width, height))
    return null;

  return (
    <div
      className="pointer-events-none absolute left-0 z-20 flex justify-center"
      style={{
        right: covered,
        // Just below the top bar, or below the "tap to connect" hint while that is showing.
        top: `calc(${linkFrom ? 144 : 84}px + env(safe-area-inset-top, 0px))`,
      }}
    >
      <button
        type="button"
        data-overlay
        className="mm-bar nm-press pointer-events-auto whitespace-nowrap rounded-full bg-base px-4 py-2 text-sm font-semibold shadow-nm"
        onClick={() =>
          viewport.glideTo(
            backToSteps(map.nodes, sizeOf, viewport.vp, width, height),
          )
        }
      >
        Back to closest map
      </button>
    </div>
  );
}
