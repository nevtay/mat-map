import type { MediaItem, MediaType } from '@/types';
import { uid } from './ids';

const VIDEO_HOSTS = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|instagram\.com|tiktok\.com|bjjfanatics\.com)$/;

/** Guess what a link points at from its host and extension. */
export function classifyUrl(u: URL): MediaType {
  const host = u.hostname.replace(/^www\./, '');
  const path = u.pathname.toLowerCase();
  if (VIDEO_HOSTS.test(host) || /\.(mp4|mov|webm)$/.test(path)) return 'video';
  if (/\.(png|jpe?g|gif|webp|avif)$/.test(path)) return 'image';
  if (/\.pdf$/.test(path)) return 'pdf';
  return 'link';
}

/** Parse user input into a URL, adding https:// when the scheme is missing. Returns null when invalid. */
export function parseUserUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : 'https://' + trimmed;
  try {
    const u = new URL(withScheme);
    return u.hostname.includes('.') ? u : null;
  } catch {
    return null;
  }
}

export function mediaFromUrl(u: URL): MediaItem {
  const name = u.hostname.replace(/^www\./, '') + (u.pathname.length > 1 ? u.pathname : '');
  return { id: uid(), kind: 'url', type: classifyUrl(u), url: u.href, name };
}

export function fileMediaType(mime: string): MediaType | null {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime === 'application/pdf') return 'pdf';
  return null;
}

export function mediaSrc(m: MediaItem): string {
  return m.dataUrl ?? m.url ?? '';
}

export function hostOf(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'link';
  }
}

export const MEDIA_TYPE_LABEL: Record<MediaType, string> = {
  video: 'Video link',
  image: 'Image link',
  pdf: 'PDF',
  link: 'Link',
};
