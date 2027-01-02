import type { MindMap } from "@/types";

/** Structural equality for plain data. Unchanged objects are shared between versions, so this stays cheap. */
function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const keys = Object.keys(x);
  return (
    keys.length === Object.keys(y).length &&
    keys.every((k) => k in y && equal(x[k], y[k]))
  );
}

/** True when two versions of a map look the same to the user (the view and save time don't count). */
export const sameContent = (a: MindMap, b: MindMap): boolean =>
  equal(a.name, b.name) && equal(a.nodes, b.nodes) && equal(a.edges, b.edges);
