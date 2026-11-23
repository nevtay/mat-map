/** Turn a map name into a safe, lowercase file name. */
export function toFilename(name: string, ext: string): string {
  const base = name
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
  return `${base || 'mat-map'}.${ext}`;
}
