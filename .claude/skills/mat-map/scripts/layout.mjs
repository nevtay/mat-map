// Places steps left to right in the order they chain, and bends connections clear of cards and labels.
// Pure: no app imports, so it can be tested on its own. build.mjs passes in the app's edgeGeometry.

const CARD_W = 196; // .mm-node width in src/index.css
const LABEL_W = 170; // .mm-elabel min-width in src/index.css
const COLUMN = CARD_W + LABEL_W + 90;
const ROW_GAP = 64;
const DUMMY_H = 44;

const lines = (text, perLine) => {
  let count = 1;
  let used = 0;
  for (const word of text.split(/\s+/)) {
    if (used && used + 1 + word.length > perLine) {
      count++;
      used = word.length;
    } else used += (used ? 1 : 0) + word.length;
  }
  return count;
};

/** Estimated card size. The browser measures the real one; this only needs to be close. */
export const cardSize = (step) => ({
  w: CARD_W,
  h:
    44 +
    23 * lines(step.title, 16) +
    (step.notes?.trim() || step.media?.length ? 29 : 0),
});

const labelSize = (label) =>
  label ? { w: LABEL_W, h: 16 + 18 * lines(label, 20) } : { w: 16, h: 16 };

/** Connections that close a loop, so layering can treat the map as a one-way flow. */
function findBackLinks(ids, links) {
  const out = new Map(ids.map((id) => [id, []]));
  const indegree = new Map(ids.map((id) => [id, 0]));
  for (const l of links) {
    out.get(l.from).push(l);
    indegree.set(l.to, indegree.get(l.to) + 1);
  }
  const state = new Map();
  const back = new Set();
  const visit = (root) => {
    const stack = [{ id: root, i: 0 }];
    state.set(root, "open");
    while (stack.length) {
      const top = stack[stack.length - 1];
      const link = out.get(top.id)[top.i++];
      if (!link) {
        state.set(top.id, "done");
        stack.pop();
      } else if (state.get(link.to) === "open") back.add(link);
      else if (!state.has(link.to)) {
        state.set(link.to, "open");
        stack.push({ id: link.to, i: 0 });
      }
    }
  };
  // Start from steps nothing leads to, then the listed order.
  for (const id of [...ids.filter((id) => !indegree.get(id)), ...ids])
    if (!state.has(id)) visit(id);
  return back;
}

/** Column of each step: one past the furthest step that leads to it. */
function findColumns(ids, forward) {
  const column = new Map(ids.map((id) => [id, 0]));
  const waiting = new Map(ids.map((id) => [id, 0]));
  for (const l of forward) waiting.set(l.to, waiting.get(l.to) + 1);
  const queue = ids.filter((id) => !waiting.get(id));
  while (queue.length) {
    const id = queue.shift();
    for (const l of forward) {
      if (l.from !== id) continue;
      column.set(l.to, Math.max(column.get(l.to), column.get(id) + 1));
      waiting.set(l.to, waiting.get(l.to) - 1);
      if (!waiting.get(l.to)) queue.push(l.to);
    }
  }
  return column;
}

/** Move a column's items toward where they want to be, keeping their order and spacing. */
function settle(items, wanted) {
  const gap = (a, b) => (a.h + b.h) / 2 + ROW_GAP;
  let offset = 0;
  const blocks = [];
  items.forEach((item, i) => {
    if (i) offset += gap(items[i - 1], item);
    // Equal spacing constraints become "must not decrease", solved by averaging neighbours that clash.
    let block = { sum: wanted(item) - offset, n: 1, items: [[item, offset]] };
    while (
      blocks.length &&
      blocks[blocks.length - 1].sum / blocks[blocks.length - 1].n >
        block.sum / block.n
    ) {
      const prev = blocks.pop();
      block = {
        sum: prev.sum + block.sum,
        n: prev.n + block.n,
        items: [...prev.items, ...block.items],
      };
    }
    blocks.push(block);
  });
  for (const b of blocks)
    for (const [item, off] of b.items) item.y = b.sum / b.n + off;
}

const overlaps = (a, b, pad = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad &&
  Math.abs(a.y - b.y) < (a.h + b.h) / 2 + pad;

const pointsOn = (g) =>
  Array.from({ length: 23 }, (_, i) => {
    const t = (i + 1) / 24;
    const u = 1 - t;
    const at = (k) =>
      u * u * u * g.p1[k] +
      3 * u * u * t * g.c1[k] +
      3 * u * t * t * g.c2[k] +
      t * t * t * g.p2[k];
    return { x: at("x"), y: at("y"), w: 0, h: 0 };
  });

/** Whether two sampled lines cross. Lines meeting at a shared card don't count, as they stop short of it. */
function cross(p, q) {
  const side = (a, b, c) =>
    Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  for (let i = 1; i < p.length; i++)
    for (let j = 1; j < q.length; j++) {
      const [a, b, c, d] = [p[i - 1], p[i], q[j - 1], q[j]];
      if (
        Math.max(a.x, b.x) < Math.min(c.x, d.x) ||
        Math.max(c.x, d.x) < Math.min(a.x, b.x)
      )
        continue;
      if (
        side(a, b, c) * side(a, b, d) < 0 &&
        side(c, d, a) * side(c, d, b) < 0
      )
        return true;
    }
  return false;
}

/**
 * @param steps  [{ id, title, notes, media }]
 * @param links  [{ from, to, label }], one destination each
 * @param edgeGeometry  the app's own curve function (src/lib/geometry.ts)
 * @returns positions by step id, a bend point (or null) per link, and how many clashes are left
 */
export function layout(steps, links, edgeGeometry) {
  const ids = steps.map((s) => s.id);
  const back = findBackLinks(ids, links);
  const flow = links.map((l) =>
    back.has(l) ? { from: l.to, to: l.from, link: l } : { ...l, link: l },
  );
  const column = findColumns(ids, flow);

  // Connections that skip columns get placeholders, which reserve room for the line.
  const items = new Map();
  for (const s of steps)
    items.set(s.id, { ...cardSize(s), col: column.get(s.id), y: 0 });
  const pairs = [];
  const placeholders = new Map();
  flow.forEach((f, i) => {
    let prev = items.get(f.from);
    const end = items.get(f.to);
    const chain = [];
    for (let c = prev.col + 1; c < end.col; c++) {
      const d = { w: 0, h: DUMMY_H, col: c, y: 0 };
      items.set(`~${i}:${c}`, d);
      pairs.push([prev, d]);
      chain.push(d);
      prev = d;
    }
    pairs.push([prev, end]);
    placeholders.set(f.link, chain);
  });

  const columns = [];
  for (const item of items.values()) (columns[item.col] ??= []).push(item);
  const before = new Map([...items.values()].map((i) => [i, []]));
  const after = new Map([...items.values()].map((i) => [i, []]));
  for (const [a, b] of pairs) {
    after.get(a).push(b);
    before.get(b).push(a);
  }

  // Order each column to untangle crossings, keeping the best order seen.
  const rank = new Map();
  const number = () =>
    columns.forEach((c) => c.forEach((x, i) => rank.set(x, i)));
  const crossings = () => {
    let n = 0;
    for (let i = 0; i < pairs.length; i++)
      for (let j = i + 1; j < pairs.length; j++) {
        const [a, b] = pairs[i];
        const [c, d] = pairs[j];
        if (
          a.col === c.col &&
          (rank.get(a) - rank.get(c)) * (rank.get(b) - rank.get(d)) < 0
        )
          n++;
      }
    return n;
  };
  const mean = (list, of, fallback) =>
    list.length ? list.reduce((t, x) => t + of(x), 0) / list.length : fallback;
  number();
  let best = { n: crossings(), columns: columns.map((c) => [...c]) };
  for (let pass = 0; pass < 12 && best.n; pass++) {
    const near = pass % 2 ? after : before;
    for (const c of pass % 2 ? [...columns].reverse() : columns) {
      const key = new Map(
        c.map((x) => [x, mean(near.get(x), (y) => rank.get(y), rank.get(x))]),
      );
      c.sort((a, b) => key.get(a) - key.get(b));
      c.forEach((x, i) => rank.set(x, i));
    }
    const n = crossings();
    if (n < best.n) best = { n, columns: columns.map((c) => [...c]) };
  }

  // Line steps up with the ones they connect to.
  for (const c of best.columns) settle(c, () => 0);
  for (let pass = 0; pass < 16; pass++) {
    const near = pass % 2 ? after : before;
    const order = pass % 2 ? [...best.columns].reverse() : best.columns;
    for (const c of order) settle(c, (x) => mean(near.get(x), (y) => y.y, x.y));
  }

  const cards = new Map(
    ids.map((id) => {
      const it = items.get(id);
      return [
        id,
        { x: it.col * COLUMN, y: Math.round(it.y), w: it.w, h: it.h },
      ];
    }),
  );

  // Pick each connection's bend: straight if it's clear, otherwise the smallest detour that is.
  const draw = (link, bend) => {
    const a = cards.get(link.from);
    const b = cards.get(link.to);
    const g = edgeGeometry(a, a, b, b, bend ?? undefined);
    return {
      points: pointsOn(g),
      label: { ...g.mid, ...labelSize(link.label) },
    };
  };
  const clashes = (link, drawn, all) => {
    let n = 0;
    for (const [id, card] of cards) {
      if (overlaps(drawn.label, card, 4)) n += 3;
      if (id === link.from || id === link.to) continue;
      if (drawn.points.some((p) => overlaps(p, card, 6))) n += 3;
    }
    for (const [other, o] of all) {
      if (other === link) continue;
      if (overlaps(drawn.label, o.label, 4)) n += 2;
      if (cross(drawn.points, o.points)) n += 0.7;
      if (link.label && o.points.some((p) => overlaps(p, drawn.label))) n += 1;
      if (other.label && drawn.points.some((p) => overlaps(p, o.label))) n += 1;
    }
    return n;
  };
  const bends = new Map(links.map((l) => [l, null]));
  const drawn = new Map(links.map((l) => [l, draw(l, null)]));
  for (let pass = 0; pass < 3; pass++) {
    for (const link of links) {
      const mid = draw(link, null).label;
      const options = [null];
      for (const d of placeholders.get(link))
        options.push({ x: d.col * COLUMN, y: d.y });
      for (const dy of [45, 80, 120, 170, 230, 300, 400, 520])
        for (const dx of [0, -70, 70])
          options.push(
            { x: mid.x + dx, y: mid.y - dy },
            { x: mid.x + dx, y: mid.y + dy },
          );
      let pick = null;
      for (const bend of options) {
        const shape = draw(link, bend);
        const detour = bend
          ? 0.1 + Math.hypot(bend.x - mid.x, bend.y - mid.y) / 1000
          : 0;
        const cost = clashes(link, shape, drawn) + detour;
        if (!pick || cost < pick.cost) pick = { cost, bend, shape };
        if (!cost) break;
      }
      bends.set(link, pick.bend);
      drawn.set(link, pick.shape);
    }
  }

  return {
    positions: cards,
    bends: links.map((l) => {
      const b = bends.get(l);
      return b && { x: Math.round(b.x), y: Math.round(b.y) };
    }),
    clashes: links.filter((l) => clashes(l, drawn.get(l), drawn) >= 2).length,
  };
}
