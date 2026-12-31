import { useCallback } from "react";
import { createConnection, createStep } from "@/lib/mapFactory";
import { canConnect } from "@/state/mapReducer";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import { useToast } from "@/state/ToastContext";
import type { Step } from "@/types";

/** Higher-level edits that touch both the map and the editor state. */
export function useMapActions() {
  const { map, apply } = useMapStore();
  const { select, setLinkFrom, setConfirmDelete } = useEditor();
  const toast = useToast();

  const addStepAt = useCallback(
    (x: number, y: number, patch?: Partial<Omit<Step, "id">>) => {
      const step = createStep(x, y, patch);
      apply({ type: "addStep", step });
      select({ type: "node", id: step.id });
      return step;
    },
    [apply, select],
  );

  /** New step beside `fromId` (linked to it), or at `fallback` when nothing is selected. */
  const addStepNear = useCallback(
    (fromId: string | null, fallback: { x: number; y: number }) => {
      const from = fromId ? map?.nodes.find((n) => n.id === fromId) : undefined;
      if (!from || !map) return addStepAt(fallback.x, fallback.y);
      const branches = map.edges.filter((e) => e.from === from.id).length;
      const step = createStep(from.x + 260, from.y + branches * 130);
      apply({ type: "addStep", step });
      apply(
        { type: "connect", connection: createConnection(from.id, step.id) },
        { key: `add:${step.id}` },
      );
      select({ type: "node", id: step.id });
      return step;
    },
    [map, apply, select, addStepAt],
  );

  const connect = useCallback(
    (from: string, to: string) => {
      setLinkFrom(null);
      if (!map || from === to) return;
      if (!canConnect(map, from, to)) {
        toast("Those steps are already connected.", { tone: "error" });
        return;
      }
      const connection = createConnection(from, to);
      apply({ type: "connect", connection });
      select({ type: "edge", id: connection.id });
      toast("Connected. Add the trigger that leads here.", { tone: "success" });
    },
    [map, apply, select, setLinkFrom, toast],
  );

  const deleteStep = useCallback(
    (id: string) => {
      apply({ type: "deleteStep", id });
      setConfirmDelete(null);
      select(null);
    },
    [apply, select, setConfirmDelete],
  );

  const deleteConnection = useCallback(
    (id: string) => {
      apply({ type: "deleteConnection", id });
      select(null);
      toast("Connection deleted. Restore with Undo.", { tone: "success" });
    },
    [apply, select, toast],
  );

  return { addStepAt, addStepNear, connect, deleteStep, deleteConnection };
}
