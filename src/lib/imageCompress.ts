export interface CompressOptions {
  /** Longest side of the resized image, in pixels. */
  maxDimension: number;
  /** Reject (throw) if compression at minimum quality still exceeds this. */
  targetBytes: number;
}

/**
 * Resizes an image to fit `maxDimension` and re-encodes it as JPEG using binary search
 * to find the highest quality that fits `targetBytes`. Not unit-tested directly
 * (same as exportPng.ts, canvas calls aren't exercised in jsdom) — callers should mock this module in tests.
 */
export async function compressImage(
  file: File,
  { maxDimension, targetBytes }: CompressOptions,
): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Couldn't read that image — try a different file.");
  }

  const scale = Math.min(
    1,
    maxDimension / Math.max(bitmap.width, bitmap.height),
  );
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't process that image.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  let minQuality = 0.1;
  let maxQuality = 1.0;
  let bestBlob: Blob | null = null;

  while (maxQuality - minQuality > 0.01) {
    const quality = (minQuality + maxQuality) / 2;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!blob) throw new Error("Couldn't process that image.");

    if (blob.size <= targetBytes) {
      bestBlob = blob;
      minQuality = quality;
    } else {
      maxQuality = quality;
    }
  }

  if (!bestBlob) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", minQuality),
    );
    if (!blob) throw new Error("Couldn't process that image.");
    if (blob.size > targetBytes) {
      throw new Error(
        `Couldn't shrink this image below ${targetBytes / (1024 * 1024)} MB — try a smaller photo.`,
      );
    }
    return blob;
  }

  return bestBlob;
}
