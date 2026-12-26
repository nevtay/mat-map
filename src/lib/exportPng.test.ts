import { exportScale } from './exportPng';

const pixels = (w: number, h: number, scale: number) => w * scale * (h * scale);

describe('exportScale', () => {
  it('keeps the full 2x for maps that fit', () => {
    expect(exportScale(1720, 1124)).toBe(2);
    expect(exportScale(3980, 898)).toBe(2);
  });

  it('lowers the scale so a big map stays under the canvas pixel limit', () => {
    const scale = exportScale(3980, 2898)!;
    expect(scale).toBeLessThan(2);
    expect(scale).toBeGreaterThan(1);
    expect(pixels(3980, 2898, scale)).toBeLessThanOrEqual(16_000_000);
  });

  it('caps the longest side for very wide maps', () => {
    const scale = exportScale(20_000, 400)!;
    expect(20_000 * scale).toBeLessThanOrEqual(16_384);
    expect(scale).toBeLessThan(1);
  });

  it('gives up when the image would be too blurry to read', () => {
    expect(exportScale(10_000, 10_000)).toBeNull();
    expect(exportScale(40_000, 100)).toBeNull();
  });

  it('allows the lowest readable scale', () => {
    expect(exportScale(8_000, 8_000)).toBe(0.5);
  });

  it('respects a lower preferred scale', () => {
    expect(exportScale(500, 400, 1)).toBe(1);
  });
});
