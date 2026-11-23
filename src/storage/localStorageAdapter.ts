import { LOCAL_MEDIA_MAX_BYTES, STORAGE_KEYS } from '@/config/constants';
import { uid } from '@/lib/ids';
import { migrate } from '@/lib/mapFactory';
import { fileMediaType } from '@/lib/media';
import type { MediaItem, MindMap } from '@/types';
import type { StorageAdapter } from './StorageAdapter';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error('Could not read that file.'));
    fr.readAsDataURL(file);
  });
}

/** Keeps every map in one localStorage entry; uploads are inlined as data URLs. */
export class LocalStorageAdapter implements StorageAdapter {
  readonly description = 'Maps are saved in this browser only.';

  constructor(
    private readonly key: string = STORAGE_KEYS.maps,
    private readonly maxUploadBytes: number = LOCAL_MEDIA_MAX_BYTES,
  ) {}

  private readAll(): MindMap[] {
    try {
      const raw = JSON.parse(localStorage.getItem(this.key) ?? '[]');
      return Array.isArray(raw) ? raw.map(migrate).filter((m): m is MindMap => !!m) : [];
    } catch {
      return [];
    }
  }

  private writeAll(maps: MindMap[]): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(maps));
    } catch {
      throw new Error('This browser’s storage is full. Remove large uploads or old maps.');
    }
  }

  async list(): Promise<MindMap[]> {
    return this.readAll();
  }

  async save(map: MindMap): Promise<void> {
    const all = this.readAll();
    const i = all.findIndex((m) => m.id === map.id);
    if (i >= 0) all[i] = map;
    else all.push(map);
    this.writeAll(all);
  }

  async remove(id: string): Promise<void> {
    this.writeAll(this.readAll().filter((m) => m.id !== id));
  }

  async upload(file: File): Promise<MediaItem> {
    const type = fileMediaType(file.type);
    if (!type) throw new Error('Use an image, video or PDF.');
    if (file.size > this.maxUploadBytes) {
      throw new Error('Files over 1.5 MB can’t be stored in this browser. Paste a link instead.');
    }
    return { id: uid(), kind: 'upload', type, name: file.name, dataUrl: await readFileAsDataUrl(file) };
  }
}
