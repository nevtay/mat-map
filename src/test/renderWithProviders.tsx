import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";
import { AppProviders } from "@/AppProviders";
import type { StorageAdapter } from "@/storage/StorageAdapter";
import type { MediaItem, MindMap } from "@/types";

/** In-memory adapter for tests; inspect `saved` to see what was persisted. */
export class MemoryAdapter implements StorageAdapter {
  readonly description = "Test storage";
  saved = new Map<string, MindMap>();
  removed: string[] = [];
  constructor(initial: MindMap[] = []) {
    initial.forEach((m) => this.saved.set(m.id, m));
  }
  async list() {
    return [...this.saved.values()];
  }
  async save(map: MindMap) {
    this.saved.set(map.id, map);
  }
  async remove(id: string) {
    this.saved.delete(id);
    this.removed.push(id);
  }
  async upload(file: File): Promise<MediaItem> {
    return {
      id: "u-" + file.name,
      kind: "upload",
      type: "image",
      name: file.name,
      dataUrl: "data:image/png;base64,AAAA",
    };
  }
}

export function renderWithProviders(
  ui: ReactElement,
  {
    adapter = new MemoryAdapter(),
    ...options
  }: { adapter?: StorageAdapter } & RenderOptions = {},
) {
  return {
    adapter,
    ...render(<AppProviders adapter={adapter}>{ui}</AppProviders>, options),
  };
}
