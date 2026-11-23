import { createMap } from '@/lib/mapFactory';
import { LocalStorageAdapter } from './localStorageAdapter';

describe('LocalStorageAdapter', () => {
  it('saves, lists, updates and removes maps', async () => {
    const store = new LocalStorageAdapter('test.maps');
    const m = createMap('Guard');
    await store.save(m);
    await store.save({ ...m, name: 'Guard v2' });
    expect(await store.list()).toEqual([expect.objectContaining({ id: m.id, name: 'Guard v2' })]);
    await store.remove(m.id);
    expect(await store.list()).toEqual([]);
  });

  it('ignores corrupt data', async () => {
    localStorage.setItem('test.maps', '{not json');
    expect(await new LocalStorageAdapter('test.maps').list()).toEqual([]);
  });

  it('inlines small uploads and rejects large or unsupported files', async () => {
    const store = new LocalStorageAdapter('test.maps', 10);
    const ok = await store.upload(new File(['abc'], 'grip.png', { type: 'image/png' }));
    expect(ok).toMatchObject({ kind: 'upload', type: 'image', name: 'grip.png' });
    expect(ok.dataUrl).toMatch(/^data:image\/png;base64,/);
    await expect(store.upload(new File(['x'.repeat(50)], 'big.png', { type: 'image/png' }))).rejects.toThrow(/1\.5 MB/);
    await expect(store.upload(new File(['x'], 'a.txt', { type: 'text/plain' }))).rejects.toThrow(/image, video or PDF/);
  });
});
