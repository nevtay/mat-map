import { CATEGORIES } from '@/config/categories';
import type { CategoryId, Connection, MindMap } from '@/types';
import { layoutSteps } from './autoLayout';
import { uid } from './ids';
import { createConnection, createMap, createStep, migrate } from './mapFactory';
import { mediaFromUrl, parseUserUrl } from './media';

export type ImportResult = { ok: true; maps: MindMap[]; warnings: string[] } | { ok: false; errors: string[] };

const CATEGORY_HINT = `Use one of: ${CATEGORIES.map((c) => c.id).join(', ')} (or their names)`;

/** Matches a category id or display name, ignoring case. */
export function resolveCategory(raw: unknown): CategoryId | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  return CATEGORIES.find((c) => c.id === v || c.name.toLowerCase() === v)?.id ?? null;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const show = (v: unknown) => JSON.stringify(v) ?? String(v);

/**
 * Turns pasted or linked JSON into maps ready to add to the library.
 * Accepts the authoring format (`steps` + `connections` with readable keys),
 * a stored map (`nodes` + `edges`), or an array of stored maps.
 */
export function parseImport(input: unknown, now = Date.now()): ImportResult {
  let data = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch (e) {
      return { ok: false, errors: [`Not valid JSON: ${e instanceof Error ? e.message : 'could not parse'}`] };
    }
  }
  if (isObj(data) && Array.isArray(data.steps)) return fromAuthoring(data, now);
  if (isObj(data) && Array.isArray(data.nodes)) return fromStored([data], now);
  if (Array.isArray(data) && data.length && data.every((m) => isObj(m) && Array.isArray(m.nodes))) return fromStored(data, now);
  return {
    ok: false,
    errors: ['Expected a map with "steps" and "connections", a saved map with "nodes" and "edges", or a list of saved maps.'],
  };
}

function fromAuthoring(d: Record<string, unknown>, now: number): ImportResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const steps = d.steps as unknown[];
  const conns = d.connections ?? [];

  if (d.name !== undefined && typeof d.name !== 'string') errors.push('name: must be a string.');
  if (!steps.length) errors.push('steps: add at least one step.');
  if (!Array.isArray(conns)) errors.push('connections: must be a list.');

  const map = createMap(typeof d.name === 'string' && d.name.trim() ? d.name.trim() : 'Imported map', now);
  const ids = new Map<string, string>();
  const positioned: Array<{ id: string; x?: number; y?: number }> = [];

  steps.forEach((raw, i) => {
    const at = `steps[${i}]`;
    if (!isObj(raw)) {
      errors.push(`${at}: must be an object.`);
      return;
    }
    const { key, title, category, notes, links, x, y } = raw;
    if (typeof key !== 'string' || !key.trim()) errors.push(`${at}.key: required, a short unique name like "closed-guard".`);
    else if (ids.has(key)) errors.push(`${at}.key: "${key}" is used by another step. Keys must be unique.`);
    if (typeof title !== 'string' || !title.trim()) errors.push(`${at}.title: required.`);
    const cat = category === undefined ? 'position' : resolveCategory(category);
    if (!cat) errors.push(`${at}.category: ${show(category)} is not a step type. ${CATEGORY_HINT}.`);
    if (notes !== undefined && typeof notes !== 'string') errors.push(`${at}.notes: must be a string.`);
    if (links !== undefined && !(Array.isArray(links) && links.every((l) => typeof l === 'string'))) {
      errors.push(`${at}.links: must be a list of URLs.`);
    }
    if ((x !== undefined && !isNum(x)) || (y !== undefined && !isNum(y))) errors.push(`${at}: x and y must be numbers.`);
    if (typeof key !== 'string' || ids.has(key)) return;

    const media = (Array.isArray(links) ? links : []).flatMap((l, j) => {
      const u = typeof l === 'string' ? parseUserUrl(l) : null;
      if (!u) warnings.push(`${at}.links[${j}]: skipped ${show(l)}, not a valid URL.`);
      return u ? [mediaFromUrl(u)] : [];
    });
    const step = createStep(isNum(x) ? x : 0, isNum(y) ? y : 0, {
      title: typeof title === 'string' ? title.trim() : '',
      category: cat ?? 'position',
      notes: typeof notes === 'string' ? notes : '',
      media,
    });
    ids.set(key, step.id);
    map.nodes.push(step);
    positioned.push({ id: step.id, x: isNum(x) && isNum(y) ? x : undefined, y: isNum(x) && isNum(y) ? y : undefined });
  });

  const pairs = new Set<string>();
  (Array.isArray(conns) ? conns : []).forEach((raw, i) => {
    const at = `connections[${i}]`;
    if (!isObj(raw)) {
      errors.push(`${at}: must be an object.`);
      return;
    }
    const { from } = raw;
    const to = typeof raw.to === 'string' ? [raw.to] : raw.to;
    const trigger = raw.trigger ?? raw.label ?? '';
    const known = (k: unknown, field: string) => {
      if (typeof k === 'string' && ids.has(k)) return true;
      errors.push(`${at}.${field}: ${show(k)} is not a step key.`);
      return false;
    };
    if (typeof trigger !== 'string') errors.push(`${at}.trigger: must be a string.`);
    if (!Array.isArray(to) || !to.length) {
      errors.push(`${at}.to: required, a step key or a list of step keys.`);
      return;
    }
    if (!known(from, 'from')) return;
    const targets: string[] = [];
    to.forEach((t, j) => {
      if (!known(t, Array.isArray(raw.to) ? `to[${j}]` : 'to')) return;
      if (t === from) errors.push(`${at}: a step can't connect to itself ("${from}").`);
      else if (pairs.has(`${from}→${t}`)) errors.push(`${at}: "${from}" → "${t}" is already connected.`);
      else {
        pairs.add(`${from}→${t}`);
        targets.push(t as string);
      }
    });
    if (targets.length) {
      map.edges.push(createConnection(ids.get(from as string)!, targets.map((t) => ids.get(t)!), typeof trigger === 'string' ? trigger.trim() : ''));
    }
  });

  if (errors.length) return { ok: false, errors };

  const placed = layoutSteps(positioned, map.edges);
  map.nodes = map.nodes.map((n) => {
    const p = placed.get(n.id);
    return p ? { ...n, x: p.x, y: p.y } : n;
  });
  return { ok: true, maps: [map], warnings };
}

function fromStored(list: unknown[], now: number): ImportResult {
  const warnings: string[] = [];
  const maps: MindMap[] = [];
  list.forEach((raw, i) => {
    // A pasted map may lack an id; it gets a fresh one below anyway.
    const m = migrate({ id: 'import', ...(raw as object) });
    if (!m) return;
    const label = list.length > 1 ? `maps[${i}] "${m.name}"` : `"${m.name}"`;
    const nodes = m.nodes
      .filter((n) => isObj(n) && typeof n.id === 'string')
      .map((n) => {
        const category = resolveCategory(n.category);
        if (!category) warnings.push(`${label}: step "${n.title}" has unknown category ${show(n.category)}, set to position.`);
        return {
          ...n,
          x: isNum(n.x) ? n.x : 0,
          y: isNum(n.y) ? n.y : 0,
          title: typeof n.title === 'string' ? n.title : 'Untitled step',
          category: category ?? 'position',
        };
      });
    const ids = new Set(nodes.map((n) => n.id));
    const edges: Connection[] = [];
    for (const e of m.edges) {
      const to = (e.to ?? []).filter((t) => ids.has(t));
      if (!ids.has(e.from) || !to.length) {
        warnings.push(`${label}: dropped connection ${show(e.id)} that points to a missing step.`);
        continue;
      }
      edges.push({ ...e, id: e.id || uid('e'), to, label: typeof e.label === 'string' ? e.label : '' });
    }
    maps.push({ ...m, id: uid('m'), createdAt: now, updatedAt: now, nodes, edges, vp: null });
  });
  return maps.length ? { ok: true, maps, warnings } : { ok: false, errors: ['No maps found to import.'] };
}
