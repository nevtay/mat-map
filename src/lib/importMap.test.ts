import { CATEGORIES } from '@/config/categories';
import { SCHEMA_VERSION } from '@/config/constants';
import { createExampleMap } from './mapFactory';
import { parseImport, resolveCategory } from './importMap';

const authoring = {
  name: 'Closed guard chain',
  steps: [
    { key: 'closed-guard', title: 'Closed guard', category: 'guard', notes: 'Feet locked high…', links: ['youtu.be/abc', 'not a url'] },
    { key: 'break-posture', title: 'Break posture', category: 'Transition' },
    { key: 'armbar', title: 'Armbar', category: 'SUBMISSION' },
    { key: 'triangle', title: 'Triangle', category: 'sub' },
  ],
  connections: [
    { from: 'closed-guard', to: 'break-posture', trigger: 'they posture' },
    { from: 'break-posture', to: ['armbar', 'triangle'], label: 'arm placement' },
  ],
};

const ok = (input: unknown) => {
  const res = parseImport(input, 1000);
  if (!res.ok) throw new Error(res.errors.join('\n'));
  return res;
};
const errorsOf = (input: unknown) => {
  const res = parseImport(input);
  if (res.ok) throw new Error('expected errors');
  return res.errors;
};
const withSteps = (steps: unknown[], connections: unknown[] = []) => ({ steps, connections });

describe('resolveCategory', () => {
  it('matches ids and names, ignoring case', () => {
    expect(resolveCategory('sub')).toBe('sub');
    expect(resolveCategory('Submission')).toBe('sub');
    expect(resolveCategory(' guard pass ')).toBe('pass');
    expect(resolveCategory('choke')).toBeNull();
  });
});

describe('parseImport: authoring format', () => {
  it('builds a stored map with real ids from readable keys', () => {
    const { maps, warnings } = ok(JSON.stringify(authoring));
    expect(maps).toHaveLength(1);
    const [m] = maps;
    expect(m).toMatchObject({ name: 'Closed guard chain', v: SCHEMA_VERSION, createdAt: 1000, updatedAt: 1000, vp: null });
    expect(m.id).toMatch(/^m/);

    const byTitle = Object.fromEntries(m.nodes.map((n) => [n.title, n]));
    expect(byTitle['Armbar'].category).toBe('sub');
    expect(byTitle['Break posture'].category).toBe('transition');
    expect(byTitle['Closed guard'].notes).toBe('Feet locked high…');
    expect(byTitle['Break posture'].notes).toBe('');
    expect(m.nodes.every((n) => n.id.startsWith('n'))).toBe(true);

    expect(m.edges).toHaveLength(2);
    expect(m.edges[0]).toMatchObject({ from: byTitle['Closed guard'].id, to: [byTitle['Break posture'].id], label: 'they posture' });
    expect(m.edges[1]).toMatchObject({ to: [byTitle['Armbar'].id, byTitle['Triangle'].id], label: 'arm placement' });

    expect(byTitle['Closed guard'].media).toEqual([expect.objectContaining({ kind: 'url', type: 'video', url: 'https://youtu.be/abc' })]);
    expect(warnings).toEqual(['steps[0].links[1]: skipped "not a url", not a valid URL.']);
  });

  it('lays out steps without coordinates and keeps given ones', () => {
    const [m] = ok({
      steps: [{ key: 'a', title: 'A', x: -500, y: 40 }, { key: 'b', title: 'B' }],
      connections: [{ from: 'a', to: 'b' }],
    }).maps;
    expect(m.nodes[0]).toMatchObject({ x: -500, y: 40 });
    expect(m.nodes[1]).toMatchObject({ x: 340, y: 0 });
  });

  it('applies defaults for name, category, trigger and connections', () => {
    const [m] = ok({ steps: [{ key: 'a', title: 'A' }] }).maps;
    expect(m.name).toBe('Imported map');
    expect(m.nodes[0].category).toBe('position');
    expect(m.edges).toEqual([]);
  });

  it.each([
    [withSteps([]), 'steps: add at least one step.'],
    [withSteps([{ title: 'A' }]), 'steps[0].key: required, a short unique name like "closed-guard".'],
    [withSteps([{ key: 'a' }]), 'steps[0].title: required.'],
    [withSteps([{ key: 'a', title: 'A' }, { key: 'a', title: 'B' }]), 'steps[1].key: "a" is used by another step. Keys must be unique.'],
    [withSteps([{ key: 'a', title: 'A', category: 'choke' }]), 'steps[0].category: "choke" is not a step type. Use one of: position, guard, pass, sweep, sub, escape, takedown, transition (or their names).'],
    [withSteps([{ key: 'a', title: 'A', x: '10' }]), 'steps[0]: x and y must be numbers.'],
    [withSteps([{ key: 'a', title: 'A' }], [{ from: 'a', to: 'armbarr' }]), 'connections[0].to: "armbarr" is not a step key.'],
    [withSteps([{ key: 'a', title: 'A' }], [{ from: 'x', to: 'a' }]), 'connections[0].from: "x" is not a step key.'],
    [withSteps([{ key: 'a', title: 'A' }], [{ from: 'a' }]), 'connections[0].to: required, a step key or a list of step keys.'],
    [withSteps([{ key: 'a', title: 'A' }], [{ from: 'a', to: 'a' }]), 'connections[0]: a step can\'t connect to itself ("a").'],
    [
      withSteps([{ key: 'a', title: 'A' }, { key: 'b', title: 'B' }], [{ from: 'a', to: 'b' }, { from: 'a', to: ['b'] }]),
      'connections[1]: "a" → "b" is already connected.',
    ],
  ])('rejects %j', (input, message) => {
    expect(errorsOf(input)).toContain(message);
  });

  it('reports every problem at once', () => {
    expect(errorsOf(withSteps([{ key: 'a' }, { title: 'B' }], [{ from: 'a', to: 'zz' }]))).toHaveLength(3);
  });
});

describe('parseImport: stored format', () => {
  it('imports a saved map under a fresh id, keeping its steps and connections', () => {
    const src = createExampleMap();
    const [m] = ok(JSON.stringify(src)).maps;
    expect(m.id).not.toBe(src.id);
    expect(m.name).toBe(src.name);
    expect(m.nodes).toEqual(src.nodes);
    expect(m.edges).toEqual(src.edges);
    expect(m).toMatchObject({ createdAt: 1000, updatedAt: 1000, vp: null });
  });

  it('imports a pasted localStorage dump of several maps', () => {
    const a = createExampleMap();
    const b = { ...createExampleMap(), name: 'Second' };
    expect(ok([a, b]).maps.map((m) => m.name)).toEqual([a.name, 'Second']);
  });

  it('drops broken connections and fixes unknown categories, with warnings', () => {
    const src = createExampleMap();
    src.nodes[0] = { ...src.nodes[0], category: 'choke' as never };
    src.edges.push({ id: 'e-bad', from: src.nodes[0].id, to: ['missing'], label: '' });
    const { maps, warnings } = ok(src);
    expect(maps[0].nodes[0].category).toBe('position');
    expect(maps[0].edges.some((e) => e.id === 'e-bad')).toBe(false);
    expect(warnings).toHaveLength(2);
  });
});

describe('parseImport: bad input', () => {
  it('reports invalid JSON', () => {
    expect(errorsOf('{ "steps": [')[0]).toMatch(/^Not valid JSON/);
  });

  it('explains the accepted shapes', () => {
    expect(errorsOf({ nodes: 'x' })[0]).toMatch(/Expected a map with "steps"/);
    expect(errorsOf([])[0]).toMatch(/Expected a map with "steps"/);
  });
});

describe('agent-facing files', () => {
  // Read from disk (jest runs from the repo root) so tsconfig needn't include files outside src/ or Node types.
  const { readFileSync } = jest.requireActual<{ readFileSync: (path: string, enc: 'utf8') => string }>('fs');
  const read = (path: string) => readFileSync(path, 'utf8');

  it('docs/example-map.json imports cleanly', () => {
    const { maps, warnings } = ok(read('docs/example-map.json'));
    expect(maps[0].nodes).toHaveLength(8);
    expect(maps[0].edges).toHaveLength(10);
    expect(warnings).toEqual([]);
  });

  it('public/map.schema.json lists exactly the categories the importer accepts', () => {
    const schema = JSON.parse(read('public/map.schema.json'));
    const allowed: string[] = schema.properties.steps.items.properties.category.enum;
    expect([...allowed].sort()).toEqual(CATEGORIES.flatMap((c) => [c.id, c.name]).sort());
  });
});
