import { useEffect, useRef } from "react";

export interface ShortcutHandlers {
  undo: () => void;
  redo: () => void;
  addStep: () => void;
  deleteSelection: () => void;
  escape: () => void;
  showShortcuts: () => void;
}

const isTyping = () => {
  const el = document.activeElement;
  return (
    !!el &&
    (el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" ||
      (el as HTMLElement).isContentEditable)
  );
};

/** `Modal` marks every dialog this way. */
const isDialogOpen = () => !!document.querySelector('[aria-modal="true"]');

/**
 * Global shortcuts: Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, N, Delete/Backspace, Escape, ?.
 * All are off while `disabled`, or while a dialog is open, so keys can't change the map behind it.
 * `Modal` handles its own Escape.
 */
export function useKeyboardShortcuts(
  handlers: ShortcutHandlers,
  disabled = false,
) {
  const ref = useRef(handlers);
  ref.current = handlers;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabledRef.current || isDialogOpen()) return;
      const h = ref.current;
      if (e.key === "Escape") {
        if (isTyping()) (document.activeElement as HTMLElement).blur();
        else h.escape();
        return;
      }
      if (isTyping()) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) h.redo();
        else h.undo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        h.deleteSelection();
      } else if (
        e.key.toLowerCase() === "n" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        h.addStep();
      } else if (e.key === "?" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        h.showShortcuts();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
