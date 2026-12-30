import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const focusablesIn = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>(FOCUSABLE),
];

/**
 * Modal dialog. Keyboard focus moves in when it opens (to the element marked `data-autofocus`, else the first
 * control), stays inside while it is open, and returns to whatever opened it when it closes.
 *
 * Rendered into `document.body`, so it covers the whole screen even when opened from inside a panel.
 */
export function Modal({
  onClose,
  label,
  children,
}: {
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) =>
      e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    (
      dialog.querySelector<HTMLElement>("[data-autofocus]") ??
      focusablesIn(dialog)[0] ??
      dialog
    ).focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const keepFocusInside = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const dialog = e.currentTarget;
    const items = focusablesIn(dialog);
    if (!items.length) {
      e.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (
      e.shiftKey &&
      (active === first || active === dialog || !dialog.contains(active))
    ) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !dialog.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      className="gutter fixed inset-0 z-[70] flex items-center justify-center bg-black/40 py-6 outline-none"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={keepFocusInside}
    >
      {children}
    </div>,
    document.body,
  );
}
