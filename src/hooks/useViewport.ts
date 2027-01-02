import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { mapBounds } from "@/lib/geometry";
import { fitViewport, zoomAround } from "@/lib/viewport";
import type { MapAction } from "@/state/mapReducer";
import type { HistoryMode } from "@/state/libraryReducer";
import type { MindMap, Size, Viewport } from "@/types";

const DEFAULT_VP: Viewport = { x: 0, y: 0, k: 1 };

export interface ViewportApi {
  vp: Viewport;
  stageRef: React.RefObject<HTMLDivElement>;
  setVp: (vp: Viewport) => void;
  /** Save the current viewport with the map after a short pause */
  persistSoon: () => void;
  zoomBy: (factor: number, at?: { x: number; y: number }) => void;
  fit: () => void;
}

/** Pan/zoom state for the canvas, restored from and saved to the open map. */
export function useViewport(
  map: MindMap | null,
  sizeOf: (id: string) => Size,
  apply: (a: MapAction, h?: HistoryMode) => void,
): ViewportApi {
  const stageRef = useRef<HTMLDivElement>(null);
  const [vp, setVpState] = useState<Viewport>(DEFAULT_VP);
  const vpRef = useRef(vp);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const mapRef = useRef(map);
  mapRef.current = map;

  const setVp = useCallback((next: Viewport) => {
    vpRef.current = next;
    setVpState(next);
  }, []);

  const persistSoon = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => apply({ type: "setViewport", vp: vpRef.current }, "skip"),
      800,
    );
  }, [apply]);

  const stageSize = () => {
    const r = stageRef.current?.getBoundingClientRect();
    return {
      w: r?.width || window.innerWidth,
      h: r?.height || window.innerHeight,
    };
  };

  const fit = useCallback(() => {
    const { w, h } = stageSize();
    setVp(fitViewport(mapBounds(mapRef.current?.nodes ?? [], sizeOf), w, h));
    persistSoon();
  }, [sizeOf, setVp, persistSoon]);

  const zoomBy = useCallback(
    (factor: number, at?: { x: number; y: number }) => {
      const { w, h } = stageSize();
      setVp(
        zoomAround(
          vpRef.current,
          vpRef.current.k * factor,
          at ?? { x: w / 2, y: h / 2 },
        ),
      );
      persistSoon();
    },
    [setVp, persistSoon],
  );

  // Restore (or fit) whenever a different map is opened.
  const mapId = map?.id;
  useLayoutEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    if (m.vp) setVp(m.vp);
    else {
      const { w, h } = stageSize();
      setVp(fitViewport(mapBounds(m.nodes, sizeOf), w, h));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapId]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { vp, stageRef, setVp, persistSoon, zoomBy, fit };
}
