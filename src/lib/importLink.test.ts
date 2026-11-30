/**
 * @jest-environment node
 */
// Node has CompressionStream, Blob.stream and Response; jsdom does not.
import { buildImportLink, fromBase64Url, hasImportInLocation, readImportFromLocation, toBase64Url } from './importLink';

const json = JSON.stringify({ name: 'Guarda fechada — “closed” guard…', steps: [{ key: 'a', title: '十字固め' }] });
const loc = (href: string) => {
  const u = new URL(href);
  return { hash: u.hash, search: u.search };
};

describe('base64url', () => {
  it('round-trips Unicode text without + / or = characters', () => {
    const enc = toBase64Url(json);
    expect(enc).not.toMatch(/[+/=]/);
    expect(fromBase64Url(enc)).toBe(json);
  });

  it('also accepts standard base64 with padding', () => {
    expect(fromBase64Url('YWI+Pj4=')).toBe('ab>>>');
  });
});

describe('import links', () => {
  const base = 'https://example.github.io/mat-map/';

  it('reads a #map= link', async () => {
    const link = await buildImportLink(json, base);
    expect(link.startsWith(`${base}#map=`)).toBe(true);
    expect(await readImportFromLocation(loc(link))).toBe(json);
  });

  it('reads a standard-base64 #map= link whose "+" was not escaped', async () => {
    expect(await readImportFromLocation({ hash: '#map=YWI+Pj4=', search: '' })).toBe('ab>>>');
  });

  it('reads a compressed #mapz= link, shorter for repetitive maps', async () => {
    const big = JSON.stringify({ steps: Array.from({ length: 40 }, (_, i) => ({ key: `s${i}`, title: 'Closed guard' })) });
    const link = await buildImportLink(big, base, { compress: true });
    expect(link).toContain('#mapz=');
    expect(link.length).toBeLessThan((await buildImportLink(big, base)).length / 2);
    expect(await readImportFromLocation(loc(link))).toBe(big);
  });

  it('fetches ?src= links', async () => {
    const fetchFn = jest.fn(async () => new Response(json));
    const text = await readImportFromLocation(loc(`${base}?src=https%3A%2F%2Fraw.example.com%2Fmap.json`), fetchFn);
    expect(fetchFn).toHaveBeenCalledWith('https://raw.example.com/map.json');
    expect(text).toBe(json);
  });

  it('explains failed fetches', async () => {
    const notFound = jest.fn(async () => new Response('', { status: 404 }));
    await expect(readImportFromLocation(loc(`${base}?src=https://x.dev/m.json`), notFound)).rejects.toThrow('HTTP 404');
    const blocked = jest.fn(async () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(readImportFromLocation(loc(`${base}?src=https://x.dev/m.json`), blocked)).rejects.toThrow(/CORS/);
  });

  it('rejects damaged links', async () => {
    await expect(readImportFromLocation({ hash: '#map=%%%', search: '' })).rejects.toThrow('damaged or cut off');
    await expect(readImportFromLocation({ hash: '#mapz=AAAA', search: '' })).rejects.toThrow('damaged or cut off');
  });

  it('ignores URLs without an import', async () => {
    expect(hasImportInLocation(loc(base))).toBe(false);
    expect(hasImportInLocation(loc(`${base}#map=abc`))).toBe(true);
    expect(hasImportInLocation(loc(`${base}?src=x`))).toBe(true);
    expect(await readImportFromLocation(loc(`${base}#other`))).toBeNull();
  });
});
