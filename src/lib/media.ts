import type { MediaItem, MediaType } from "@/types";
import { uid } from "./ids";

const VIDEO_HOSTS =
  /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|instagram\.com|tiktok\.com|bjjfanatics\.com)$/;

/** Guess what a link points at from its host and extension. */
export function classifyUrl(u: URL): MediaType {
  const host = u.hostname.replace(/^www\./, "");
  const path = u.pathname.toLowerCase();
  if (VIDEO_HOSTS.test(host) || /\.(mp4|mov|webm)$/.test(path)) return "video";
  if (/\.(png|jpe?g|gif|webp|avif)$/.test(path)) return "image";
  return "link";
}

/** Parse user input into a URL, adding https:// when the scheme is missing. Returns null when invalid. */
export function parseUserUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : "https://" + trimmed;
  try {
    const u = new URL(withScheme);
    return u.hostname.includes(".") ? u : null;
  } catch {
    return null;
  }
}

export function mediaFromUrl(u: URL): MediaItem {
  const name =
    u.hostname.replace(/^www\./, "") +
    (u.pathname.length > 1 ? u.pathname : "");
  return { id: uid(), kind: "url", type: classifyUrl(u), url: u.href, name };
}

/** What kind of file can be uploaded directly. Video and PDF aren't supported as direct uploads — paste a link instead. */
export function fileMediaType(mime: string): "image" | null {
  return mime.startsWith("image/") ? "image" : null;
}

/** The link target if it is a plain web address; anything else (javascript:, data:, garbage) gets no href. */
export function safeHref(src: string): string | undefined {
  try {
    const { protocol } = new URL(src);
    return protocol === "https:" || protocol === "http:" ? src : undefined;
  } catch {
    return undefined;
  }
}

export function mediaSrc(m: MediaItem): string {
  return m.dataUrl ?? m.url ?? "";
}

export function hostOf(url?: string): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
}

export const MEDIA_TYPE_LABEL: Record<MediaType, string> = {
  video: "Video link",
  image: "Image link",
  link: "Link",
};
