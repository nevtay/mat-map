import { LAYOUT_COL, LAYOUT_ROW, layoutSteps } from './autoLayout';

const edge = (from: string, ...to: string[]) => ({ from, to });

describe('layoutSteps', () => {
  it('puts each step one column right of its parent, centred vertically', () => {
    const out = layoutSteps([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], [edge('a', 'b', 'c'), edge('b', 'd')]);
    expect(out.get('a')).toEqual({ x: 0, y: 0 });
    expect(out.get('b')).toEqual({ x: LAYOUT_COL, y: -LAYOUT_ROW / 2 });
    expect(out.get('c')).toEqual({ x: LAYOUT_COL, y: LAYOUT_ROW / 2 });
    expect(out.get('d')).toEqual({ x: 2 * LAYOUT_COL, y: 0 });
  });

  it('never stacks two steps in the same spot', () => {
    const steps = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id }));
    const out = layoutSteps(steps, [edge('a', 'b', 'c', 'd'), edge('e', 'f')]);
    const spots = new Set([...out.values()].map((p) => `${p.x},${p.y}`));
    expect(spots.size).toBe(steps.length);
  });

  it('handles a cycle with no start step', () => {
    const out = layoutSteps([{ id: 'a' }, { id: 'b' }], [edge('a', 'b'), edge('b', 'a')]);
    expect(out.get('a')).toEqual({ x: 0, y: 0 });
    expect(out.get('b')).toEqual({ x: LAYOUT_COL, y: 0 });
  });

  it('keeps given coordinates and only places the rest', () => {
    const out = layoutSteps([{ id: 'a', x: 50, y: 60 }, { id: 'b' }], [edge('a', 'b')]);
    expect(out.has('a')).toBe(false);
    expect(out.get('b')).toEqual({ x: LAYOUT_COL, y: 0 });
  });

  it('returns nothing when every step has coordinates', () => {
    expect(layoutSteps([{ id: 'a', x: 1, y: 2 }], []).size).toBe(0);
  });
});
