import {
  LOCAL_MEDIA_HARD_REJECT_BYTES,
  LOCAL_MEDIA_MAX_BYTES,
  STORAGE_KEYS,
} from "@/config/constants";
import { compressImage } from "@/lib/imageCompress";
import { uid } from "@/lib/ids";
import { migrate } from "@/lib/mapFactory";
import { fileMediaType } from "@/lib/media";
import type { MediaItem, MindMap } from "@/types";
import { StorageFullError, type StorageAdapter } from "./StorageAdapter";

/** Longest side an uploaded image is resized to before re-encoding. */
const MAX_IMAGE_DIMENSION = 1280;

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error("Could not read that file."));
    fr.readAsDataURL(blob);
  });
}

/** Keeps every map in one localStorage entry; uploads are inlined as data URLs. */
export class LocalStorageAdapter implements StorageAdapter {
  readonly description = "Maps are saved in this browser only.";

  constructor(
    private readonly key: string = STORAGE_KEYS.maps,
    private readonly maxUploadBytes: number = LOCAL_MEDIA_MAX_BYTES,
  ) {}

  private readAll(): MindMap[] {
    try {
      const raw = JSON.parse(localStorage.getItem(this.key) ?? "[]");
      return Array.isArray(raw)
        ? raw.map(migrate).filter((m): m is MindMap => !!m)
        : [];
    } catch {
      return [];
    }
  }

  private writeAll(maps: MindMap[]): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(maps));
    } catch {
      throw new StorageFullError(
        "This browser’s storage is full. Remove large uploads or old maps.",
      );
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
    if (!type) {
      throw new Error(
        file.type.startsWith("video/")
          ? "Videos can’t be uploaded directly — paste a YouTube, Vimeo or other link instead."
          : "Use an image (PNG, JPG, GIF, WEBP or AVIF), or paste a link.",
      );
    }
    if (file.size > LOCAL_MEDIA_HARD_REJECT_BYTES) {
      throw new Error("Files over 5 MB can’t be used here.");
    }

    const compressed = await compressImage(file, {
      maxDimension: MAX_IMAGE_DIMENSION,
      targetBytes: this.maxUploadBytes,
    });
    return {
      id: uid(),
      kind: "upload",
      type,
      name: file.name,
      dataUrl: await readBlobAsDataUrl(compressed),
    };
  }
}
