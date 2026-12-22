import { createExampleMap } from './mapFactory';
import { mapToJsonBlob } from './exportJson';

/** Read a Blob's text with FileReader (Blob.text() isn't available in every jsdom version). */
const readText = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error);
    fr.readAsText(blob);
  });

describe('mapToJsonBlob', () => {
  it('is a JSON file that round-trips back to the same map', async () => {
    const map = createExampleMap();
    const blob = mapToJsonBlob(map);
    expect(blob.type).toBe('application/json');
    expect(JSON.parse(await readText(blob))).toEqual(map);
  });
});
