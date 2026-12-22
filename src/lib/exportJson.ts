import type { MindMap } from '@/types';

/**
 * The whole map as a JSON file. Uploaded images stay inline (as data URLs),
 * so the file can be opened or imported later without the original storage.
 */
export function mapToJsonBlob(map: MindMap): Blob {
  return new Blob([JSON.stringify(map, null, 2)], { type: 'application/json' });
}
