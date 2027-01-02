import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Selection } from "@/types";

/** UI state that is not saved with the map: selection, tap-to-connect, open drawers. */
export interface EditorState {
  selection: Selection;
  select: (s: Selection) => void;
  linkFrom: string | null;
  setLinkFrom: (id: string | null) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  /** Step id waiting on in-panel delete confirmation */
  confirmDelete: string | null;
  setConfirmDelete: (id: string | null) => void;
}

const EditorCtx = createContext<EditorState | null>(null);

export function EditorProvider({ children }: { children: ReactNode }) {
  const [selection, select] = useState<Selection>(null);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const value = useMemo(
    () => ({
      selection,
      select: (s: Selection) => {
        setConfirmDelete(null);
        select(s);
      },
      linkFrom,
      setLinkFrom,
      drawerOpen,
      setDrawerOpen,
      confirmDelete,
      setConfirmDelete,
    }),
    [selection, linkFrom, drawerOpen, confirmDelete],
  );
  return <EditorCtx.Provider value={value}>{children}</EditorCtx.Provider>;
}

export function useEditor(): EditorState {
  const ctx = useContext(EditorCtx);
  if (!ctx) throw new Error("useEditor must be used inside <EditorProvider>");
  return ctx;
}
