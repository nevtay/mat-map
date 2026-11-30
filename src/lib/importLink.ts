/**
 * Import links let an agent hand over a map as a URL, with no server:
 *   #map=<base64url JSON>                 plain, easy to build anywhere
 *   #mapz=<base64url deflate-raw JSON>    compressed, for bigger maps
 *   ?src=<https URL of a JSON file>       fetched (the host must allow CORS)
 * The hash is never sent to the server, so long maps don't hit URL limits.
 */

export function toBase64Url(text: string): string {
  return bytesToBase64Url(new TextEncoder().encode(text));
}

export function fromBase64Url(s: string): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(base64UrlToBytes(s));
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(s: string): Uint8Array {
  // Accepts base64url and standard base64, with or without padding.
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').replace(/[\s=]/g, '');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export const canCompress = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

export async function deflateToBase64Url(text: string): Promise<string> {
  return bytesToBase64Url(await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw')));
}

export async function inflateFromBase64Url(s: string): Promise<string> {
  if (!canCompress()) throw new Error('This browser can’t open compressed (#mapz=) links. Use a #map= link instead.');
  return new TextDecoder().decode(await pipe(base64UrlToBytes(s), new DecompressionStream('deflate-raw')));
}

/** Builds a link that imports `json` when opened. `base` is the app URL, e.g. https://you.github.io/mat-map/ */
export async function buildImportLink(json: string, base: string, { compress = false } = {}): Promise<string> {
  const url = new URL(base);
  url.search = '';
  url.hash = compress ? `mapz=${await deflateToBase64Url(json)}` : `map=${toBase64Url(json)}`;
  return url.href;
}

type Loc = Pick<Location, 'hash' | 'search'>;

export function hasImportInLocation(loc: Loc): boolean {
  return /^#mapz?=/.test(loc.hash) || new URLSearchParams(loc.search).has('src');
}

/**
 * Reads the JSON text an import link carries, or null when the URL has none.
 * Throws an Error with a readable message when the link is broken.
 */
export async function readImportFromLocation(loc: Loc, fetchFn: typeof fetch = (...a) => fetch(...a)): Promise<string | null> {
  // Parsed by hand: URLSearchParams would turn a standard-base64 "+" into a space.
  const m = /^#(mapz?)=([^&]*)/.exec(loc.hash);
  try {
    const data = m ? decodeURIComponent(m[2]) : '';
    if (m?.[1] === 'mapz') return await inflateFromBase64Url(data);
    if (m?.[1] === 'map') return fromBase64Url(data);
  } catch (e) {
    throw new Error(e instanceof Error && e.message.includes('#map=') ? e.message : 'The import link is damaged or cut off.');
  }
  const src = new URLSearchParams(loc.search).get('src');
  if (!src) return null;
  let res: Response;
  try {
    res = await fetchFn(src);
  } catch {
    throw new Error(`Could not fetch ${src}. The site may block requests from other sites (CORS).`);
  }
  if (!res.ok) throw new Error(`Could not fetch ${src} (HTTP ${res.status}).`);
  return res.text();
}

/** Removes the import from the address bar so a refresh doesn't import again. */
export function clearImportFromLocation(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('src');
  if (/^#mapz?=/.test(url.hash)) url.hash = '';
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
}
