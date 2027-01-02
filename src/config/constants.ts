export const SCHEMA_VERSION = 3;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2.5;
export const GRID_SIZE = 24;
export const DEFAULT_NODE_SIZE = { w: 196, h: 90 };
export const HISTORY_LIMIT = 60;
export const SAVE_DEBOUNCE_MS = 500;
/** What actually gets stored: the post-compression cap for images, and the direct cap for PDFs (no compression possible). */
export const LOCAL_MEDIA_MAX_BYTES = 1.5 * 1024 * 1024;
/** Reject the original file outright above this, before even attempting to process it. */
export const LOCAL_MEDIA_HARD_REJECT_BYTES = 5 * 1024 * 1024;
/** Largest plan file the importer will read. */
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
/** Failure toasts that carry advice stay up long enough to read it. */
export const LONG_TOAST_MS = 10000;

export const STORAGE_KEYS = {
  maps: "matmap.maps.v1",
  lastMap: "matmap.last",
  theme: "matmap.theme",
  viewOnly: "matmap.viewOnly",
} as const;
