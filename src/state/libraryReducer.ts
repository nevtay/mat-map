import { HISTORY_LIMIT } from "@/config/constants";
import { sameContent } from "@/lib/sameContent";
import type { MindMap } from "@/types";
import { mapReducer, type MapAction } from "./mapReducer";

/**
 * How an edit interacts with undo:
 * - 'push'  records a new undo step
 * - 'skip'  changes the map without an undo step (viewport, mid-drag moves)
 * - { key } groups consecutive edits with the same key into one step (typing)
 */
export type HistoryMode = "push" | "skip" | { key: string };

export interface LibraryState {
  maps: MindMap[];
  currentId: string | null;
  past: MindMap[];
  future: MindMap[];
  /** Key of the last grouped edit, so typing coalesces into one undo step */
  groupKey: string | null;
  /** The open map either side of the latest undo or redo, so the view can follow the change */
  restored: { before: MindMap; after: MindMap } | null;
  loaded: boolean;
}

export type LibraryAction =
  | { type: "load"; maps: MindMap[]; currentId: string | null }
  | { type: "apply"; action: MapAction; history?: HistoryMode; now?: number }
  | { type: "checkpoint" }
  | { type: "endGroup" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "add"; map: MindMap; open?: boolean }
  | { type: "open"; id: string }
  | { type: "delete"; id: string; fallback: MindMap }
  | { type: "renameOther"; id: string; name: string; now?: number };

export const initialLibrary: LibraryState = {
  maps: [],
  currentId: null,
  past: [],
  future: [],
  groupKey: null,
  restored: null,
  loaded: false,
};

export const currentMap = (s: LibraryState): MindMap | null =>
  s.maps.find((m) => m.id === s.currentId) ?? null;

const replaceMap = (maps: MindMap[], next: MindMap) =>
  maps.map((m) => (m.id === next.id ? next : m));
const pushPast = (past: MindMap[], m: MindMap) =>
  [...past, m].slice(-HISTORY_LIMIT);
const freshHistory = {
  past: [],
  future: [],
  groupKey: null,
  restored: null,
};

export function libraryReducer(
  s: LibraryState,
  a: LibraryAction,
): LibraryState {
  switch (a.type) {
    case "load":
      return {
        ...s,
        ...freshHistory,
        maps: a.maps,
        currentId: a.currentId,
        loaded: true,
      };

    case "apply": {
      const cur = currentMap(s);
      if (!cur) return s;
      const nextMap = mapReducer(cur, a.action);
      if (nextMap === cur) return s;
      const updated = { ...nextMap, updatedAt: a.now ?? Date.now() };
      const mode = a.history ?? "push";
      if (mode === "skip") return { ...s, maps: replaceMap(s.maps, updated) };
      const key = typeof mode === "object" ? mode.key : null;
      const grouped = key !== null && key === s.groupKey;
      // Typing that ends up where it began (e.g. the text box's own Ctrl/Cmd+Z) leaves nothing to undo.
      if (grouped && sameContent(s.past[s.past.length - 1], updated))
        return {
          ...s,
          maps: replaceMap(s.maps, updated),
          past: s.past.slice(0, -1),
          future: [],
          groupKey: null,
        };
      return {
        ...s,
        maps: replaceMap(s.maps, updated),
        past: grouped ? s.past : pushPast(s.past, cur),
        future: [],
        groupKey: key,
      };
    }

    case "checkpoint": {
      const cur = currentMap(s);
      return cur
        ? { ...s, past: pushPast(s.past, cur), future: [], groupKey: null }
        : s;
    }

    case "endGroup":
      return s.groupKey === null ? s : { ...s, groupKey: null };

    case "undo": {
      const cur = currentMap(s);
      const prev = s.past[s.past.length - 1];
      if (!cur || !prev) return s;
      return {
        ...s,
        maps: replaceMap(s.maps, prev),
        past: s.past.slice(0, -1),
        future: [...s.future, cur],
        restored: { before: cur, after: prev },
        groupKey: null,
      };
    }

    case "redo": {
      const cur = currentMap(s);
      const next = s.future[s.future.length - 1];
      if (!cur || !next) return s;
      return {
        ...s,
        maps: replaceMap(s.maps, next),
        past: pushPast(s.past, cur),
        future: s.future.slice(0, -1),
        restored: { before: cur, after: next },
        groupKey: null,
      };
    }

    case "add":
      return {
        ...s,
        maps: [a.map, ...s.maps],
        ...(a.open === false ? {} : { currentId: a.map.id, ...freshHistory }),
      };

    case "open":
      return s.maps.some((m) => m.id === a.id)
        ? { ...s, currentId: a.id, ...freshHistory }
        : s;

    case "delete": {
      let maps = s.maps.filter((m) => m.id !== a.id);
      if (!maps.length) maps = [a.fallback];
      if (s.currentId !== a.id) return { ...s, maps };
      const next = [...maps].sort((x, y) => y.updatedAt - x.updatedAt)[0];
      return { ...s, maps, currentId: next.id, ...freshHistory };
    }

    case "renameOther":
      return {
        ...s,
        maps: s.maps.map((m) =>
          m.id === a.id
            ? { ...m, name: a.name, updatedAt: a.now ?? Date.now() }
            : m,
        ),
      };

    default:
      return s;
  }
}
