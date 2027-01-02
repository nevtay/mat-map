import { useCallback, useMemo, useRef, useState } from "react";
import { DEFAULT_NODE_SIZE } from "@/config/constants";
import type { Size } from "@/types";

export interface NodeSizes {
  sizeOf: (id: string) => Size;
  report: (id: string, w: number, h: number) => void;
  /** Changes whenever a measured size changes, so edges can redraw */
  version: number;
}

/** Rendered size of each step card, measured by StepCard and read by connections, fit and export. */
export function useNodeSizes(): NodeSizes {
  const sizes = useRef(new Map<string, Size>());
  const [version, setVersion] = useState(0);

  const sizeOf = useCallback(
    (id: string) => sizes.current.get(id) ?? DEFAULT_NODE_SIZE,
    [],
  );
  const report = useCallback((id: string, w: number, h: number) => {
    if (!w || !h) return; // not laid out (e.g. jsdom)
    const prev = sizes.current.get(id);
    if (prev && prev.w === w && prev.h === h) return;
    sizes.current.set(id, { w, h });
    setVersion((v) => v + 1);
  }, []);

  return useMemo(
    () => ({ sizeOf, report, version }),
    [sizeOf, report, version],
  );
}
