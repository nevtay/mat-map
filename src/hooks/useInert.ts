import { useLayoutEffect, useRef } from "react";

/**
 * Sets the `inert` attribute (React 18 has no prop for it) so hidden or covered content can't be tabbed into.
 * A layout effect, so it's lifted before a dialog opening in the same render looks for its opener.
 */
export function useInert<T extends HTMLElement>(inert: boolean) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    if (inert) ref.current.setAttribute("inert", "");
    else ref.current.removeAttribute("inert");
  }, [inert]);
  return ref;
}
