import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { SAVE_DEBOUNCE_MS, STORAGE_KEYS } from "@/config/constants";
import { cloneMap, createExampleMap, createMap } from "@/lib/mapFactory";
import type { StorageAdapter } from "@/storage/StorageAdapter";
import type { MindMap } from "@/types";
import {
  currentMap,
  initialLibrary,
  libraryReducer,
  type HistoryMode,
  type LibraryState,
} from "./libraryReducer";
import type { MapAction } from "./mapReducer";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export interface MapStore {
  maps: MindMap[];
  map: MindMap | null;
  loaded: boolean;
  canUndo: boolean;
  canRedo: boolean;
  restored: LibraryState["restored"];
  /** View mode: maps can be opened, panned and read, but nothing in them can change. */
  viewOnly: boolean;
  setViewOnly: (on: boolean) => void;
  saveStatus: SaveStatus;
  saveError: string | null;
  adapter: StorageAdapter;
  apply: (action: MapAction, history?: HistoryMode) => void;
  checkpoint: () => void;
  endGroup: () => void;
  undo: () => void;
  redo: () => void;
  createMap: (name?: string) => MindMap;
  addExample: () => void;
  /** Saves the map through the adapter first, then opens it. Rejects (adding nothing) if the save fails. */
  importMap: (map: MindMap) => Promise<void>;
  openMap: (id: string) => void;
  renameMap: (id: string, name: string) => void;
  duplicateMap: (id: string) => void;
  deleteMap: (id: string) => void;
}

const MapStoreCtx = createContext<MapStore | null>(null);

function readLastMapId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.lastMap);
  } catch {
    return null;
  }
}

function readViewOnly(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.viewOnly) === "true";
  } catch {
    return false;
  }
}

export function MapStoreProvider({
  adapter,
  children,
}: {
  adapter: StorageAdapter;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(libraryReducer, initialLibrary);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [viewOnly, setViewOnlyState] = useState(readViewOnly);
  const setViewOnly = useCallback((on: boolean) => {
    setViewOnlyState(on);
    dispatch({ type: "endGroup" });
    try {
      localStorage.setItem(STORAGE_KEYS.viewOnly, String(on));
    } catch {
      /* storage unavailable */
    }
  }, []);
  /** Last version of each map handed to the adapter, by id */
  const saved = useRef(new Map<string, MindMap>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // Load once.
  useEffect(() => {
    let cancelled = false;
    adapter
      .list()
      .catch(() => [] as MindMap[])
      .then((stored) => {
        if (cancelled) return;
        if (stored.length) {
          stored.forEach((m) => saved.current.set(m.id, m));
          const last = readLastMapId();
          const pick =
            stored.find((m) => m.id === last) ??
            [...stored].sort((a, b) => b.updatedAt - a.updatedAt)[0];
          dispatch({ type: "load", maps: stored, currentId: pick.id });
        } else {
          const example = createExampleMap();
          dispatch({ type: "load", maps: [example], currentId: example.id });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [adapter]);

  // Persist changed maps (debounced per map) and removals.
  useEffect(() => {
    if (!state.loaded) return;
    const live = new Set(state.maps.map((m) => m.id));
    for (const m of state.maps) {
      if (saved.current.get(m.id) === m) continue;
      setSaveStatus("saving");
      clearTimeout(timers.current.get(m.id));
      timers.current.set(
        m.id,
        setTimeout(() => {
          timers.current.delete(m.id);
          adapter
            .save(m)
            .then(() => {
              saved.current.set(m.id, m);
              setSaveError(null);
              if (!timers.current.size) setSaveStatus("saved");
            })
            .catch((e: unknown) => {
              setSaveStatus("error");
              setSaveError(e instanceof Error ? e.message : "Save failed.");
            });
        }, SAVE_DEBOUNCE_MS),
      );
    }
    for (const id of [...saved.current.keys()]) {
      if (live.has(id)) continue;
      saved.current.delete(id);
      clearTimeout(timers.current.get(id));
      timers.current.delete(id);
      adapter
        .remove(id)
        .catch(() => setSaveError("Could not delete that map."));
    }
  }, [state.maps, state.loaded, adapter]);

  // Remember the open map on this device.
  useEffect(() => {
    if (!state.currentId) return;
    try {
      localStorage.setItem(STORAGE_KEYS.lastMap, state.currentId);
    } catch {
      /* storage unavailable */
    }
  }, [state.currentId]);

  const apply = useCallback(
    (action: MapAction, history?: HistoryMode) => {
      // The one change view mode allows: remembering where the user is looking.
      if (viewOnly && action.type !== "setViewport") return;
      dispatch({ type: "apply", action, history });
    },
    [viewOnly],
  );

  const store = useMemo<MapStore>(() => {
    const full: MapStore = {
      maps: state.maps,
      map: currentMap(state),
      loaded: state.loaded,
      canUndo: !viewOnly && state.past.length > 0,
      canRedo: !viewOnly && state.future.length > 0,
      restored: state.restored,
      viewOnly,
      setViewOnly,
      saveStatus,
      saveError,
      adapter,
      apply,
      checkpoint: () => dispatch({ type: "checkpoint" }),
      endGroup: () => dispatch({ type: "endGroup" }),
      undo: () => dispatch({ type: "undo" }),
      redo: () => dispatch({ type: "redo" }),
      createMap: (name?: string) => {
        const m = createMap(name);
        dispatch({ type: "add", map: m });
        return m;
      },
      addExample: () => dispatch({ type: "add", map: createExampleMap() }),
      importMap: async (map) => {
        await adapter.save(map);
        // Marked as saved so the debounced save below doesn't write it a second time.
        saved.current.set(map.id, map);
        dispatch({ type: "add", map });
      },
      openMap: (id) => dispatch({ type: "open", id }),
      renameMap: (id, name) =>
        id === state.currentId
          ? dispatch({
              type: "apply",
              action: { type: "rename", name },
              history: { key: "rename" },
            })
          : dispatch({ type: "renameOther", id, name }),
      duplicateMap: (id) => {
        const src = state.maps.find((m) => m.id === id);
        if (src)
          dispatch({
            type: "add",
            map: cloneMap(src, `${src.name} (copy)`),
            open: false,
          });
      },
      deleteMap: (id) =>
        dispatch({ type: "delete", id, fallback: createMap() }),
    };
    if (!viewOnly) return full;
    const blocked = () => {};
    return {
      ...full,
      checkpoint: blocked,
      undo: blocked,
      redo: blocked,
      // Hands back a map without adding it.
      createMap: (name?: string) => createMap(name),
      addExample: blocked,
      importMap: () => Promise.reject(new Error("View mode is on.")),
      renameMap: blocked,
      duplicateMap: blocked,
      deleteMap: blocked,
    };
  }, [state, saveStatus, saveError, adapter, apply, viewOnly, setViewOnly]);

  return <MapStoreCtx.Provider value={store}>{children}</MapStoreCtx.Provider>;
}

export function useMapStore(): MapStore {
  const ctx = useContext(MapStoreCtx);
  if (!ctx)
    throw new Error("useMapStore must be used inside <MapStoreProvider>");
  return ctx;
}
