import { useEffect, useRef } from 'react';

/** Sets the `inert` attribute (React 18 has no prop for it) so hidden drawers can't be tabbed into. */
export function useInert<T extends HTMLElement>(inert: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!ref.current) return;
    if (inert) ref.current.setAttribute('inert', '');
    else ref.current.removeAttribute('inert');
  }, [inert]);
  return ref;
}
