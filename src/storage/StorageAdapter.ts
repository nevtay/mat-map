import type { MediaItem, MindMap } from '@/types';

/**
 * Where maps and uploads live. The app only talks to this interface, so a
 * backend (Supabase, Firebase, your own API) can replace localStorage by
 * implementing it and passing it to <MapStoreProvider adapter={...}>.
 */
export interface StorageAdapter {
  /** Short description shown in the maps drawer */
  readonly description: string;
  list(): Promise<MindMap[]>;
  save(map: MindMap): Promise<void>;
  remove(id: string): Promise<void>;
  /** Store an uploaded file and return the media record; throw an Error with a readable message on failure. */
  upload(file: File): Promise<MediaItem>;
}
