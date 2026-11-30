import { useCallback, useEffect, useRef } from 'react';
import { clearImportFromLocation, hasImportInLocation, readImportFromLocation } from '@/lib/importLink';
import { parseImport, type ImportResult } from '@/lib/importMap';
import { useEditor } from '@/state/EditorContext';
import { useMapStore } from '@/state/MapStoreContext';
import { useToast } from '@/state/ToastContext';

/** Parses JSON text and, when it is valid, adds and opens the maps. Returns the result either way. */
export function useImport(): (text: string) => ImportResult {
  const { importMaps } = useMapStore();
  const { select, setDrawerOpen } = useEditor();
  const toast = useToast();
  return useCallback(
    (text: string) => {
      const res = parseImport(text);
      if (!res.ok) return res;
      importMaps(res.maps);
      select(null);
      setDrawerOpen(false);
      toast(res.maps.length === 1 ? `Imported “${res.maps[0].name}”` : `Imported ${res.maps.length} maps`);
      return res;
    },
    [importMaps, select, setDrawerOpen, toast],
  );
}

/**
 * Imports the map carried by the page URL (#map=, #mapz= or ?src=) once the
 * library has loaded. On failure, `onFailed` gets the text (if any) and errors.
 */
export function useImportFromUrl(onFailed: (text: string, errors: string[]) => void): void {
  const { loaded } = useMapStore();
  const run = useImport();
  const started = useRef(false);

  useEffect(() => {
    if (!loaded || started.current || !hasImportInLocation(window.location)) return;
    started.current = true;
    const loc = { hash: window.location.hash, search: window.location.search };
    clearImportFromLocation();
    readImportFromLocation(loc)
      .then((text) => {
        if (text === null) return;
        const res = run(text);
        if (!res.ok) onFailed(text, res.errors);
      })
      .catch((e: unknown) => onFailed('', [e instanceof Error ? e.message : 'Could not read the import link.']));
  }, [loaded, run, onFailed]);
}
