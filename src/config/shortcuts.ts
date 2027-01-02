/** What the shortcuts popup lists. The keys themselves are handled in `useKeyboardShortcuts` and the canvas. */
export const SHORTCUT_GROUPS = [
  {
    title: "Keyboard",
    items: [
      { action: "Add a step", keys: "N" },
      { action: "Copy selected step", keys: "Ctrl/⌘ + C" },
      { action: "Paste step", keys: "Ctrl/⌘ + V" },
      { action: "Delete selected", keys: "Delete / ⌫" },
      { action: "Undo", keys: "Ctrl/⌘ + Z" },
      { action: "Redo", keys: "Shift + Ctrl/⌘ + Z" },
      { action: "Cancel or close", keys: "Esc" },
      { action: "Show this list", keys: "?" },
    ],
  },
  {
    title: "Mouse and trackpad",
    items: [{ action: "Add a step at a spot", keys: "Double-click the mat" }],
  },
];
