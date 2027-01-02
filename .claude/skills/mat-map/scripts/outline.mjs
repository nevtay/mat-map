// Checks an outline and turns it into a Mat Map plan (without positions). Pure, no app imports.

/** "754", "12:34" or "1:02:03" → seconds, or null if it isn't a time. */
export function toSeconds(at) {
  if (typeof at === "number") return at >= 0 ? Math.floor(at) : null;
  if (typeof at !== "string" || !/^\d+(:[0-5]?\d){0,2}$/.test(at.trim()))
    return null;
  return at
    .trim()
    .split(":")
    .reduce((total, part) => total * 60 + Number(part), 0);
}

export function clock(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** The video link opened at a moment. Sites without a known time format get the plain link. */
export function linkAt(url, seconds) {
  const u = new URL(url);
  const host = u.hostname.replace(/^(www|m)\./, "");
  if (host === "youtube.com" || host === "youtu.be") {
    u.searchParams.delete("start");
    u.searchParams.set("t", `${seconds}s`);
  } else if (host === "vimeo.com") u.hash = `t=${seconds}s`;
  return u.href;
}

const isText = (v) => typeof v === "string" && v.trim() !== "";
const isWebUrl = (v) => {
  try {
    return /^https?:$/.test(new URL(v).protocol);
  } catch {
    return false;
  }
};

const KEYS = {
  outline: ["name", "source", "steps", "connections"],
  source: ["url", "title"],
  step: ["id", "title", "type", "notes", "at", "links"],
  link: ["url", "name"],
  connection: ["from", "to", "when"],
};

/**
 * @param outline       parsed outline file
 * @param categoryIds   step types the app knows
 * @param classifyUrl   the app's own link classifier (src/lib/media.ts)
 * @returns every error at once, warnings, steps ready to lay out, and one link per destination
 */
export function readOutline(outline, categoryIds, classifyUrl) {
  const errors = [];
  const warnings = [];
  const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  const unknownKeys = (value, kind, where) => {
    for (const key of Object.keys(value))
      if (!KEYS[kind].includes(key))
        errors.push(
          `${where}: unknown field "${key}". Use: ${KEYS[kind].join(", ")}.`,
        );
  };
  const fail = () => ({ errors, warnings, steps: [], links: [] });

  if (!isObj(outline)) {
    errors.push("The outline must be a JSON object.");
    return fail();
  }
  unknownKeys(outline, "outline", "Outline");
  if (!isText(outline.name)) errors.push('Outline: "name" is missing.');
  else if (outline.name.trim().length > 120)
    errors.push('Outline: "name" is over 120 characters.');
  if (!Array.isArray(outline.steps) || !outline.steps.length)
    errors.push('Outline: "steps" must be a list with at least one step.');
  if (!Array.isArray(outline.connections))
    errors.push('Outline: "connections" must be a list (it can be empty).');
  const { source } = outline;
  if (source !== undefined) {
    if (!isObj(source) || !isWebUrl(source.url))
      errors.push('Outline: "source" needs an http(s) "url".');
    else {
      unknownKeys(source, "source", "Source");
      if (source.title !== undefined && !isText(source.title))
        errors.push('Source: "title" must be text.');
    }
  }
  if (errors.length) return fail();

  const ids = new Set();
  const steps = [];
  const media = (url, name) => ({
    id: `media-${steps.length}-${name}`,
    kind: "url",
    type: classifyUrl(new URL(url)),
    name: name.slice(0, 300),
    url,
  });
  outline.steps.forEach((s, i) => {
    if (!isObj(s)) return errors.push(`Step ${i + 1} must be an object.`);
    const where = `Step "${s.id ?? i + 1}"`;
    unknownKeys(s, "step", where);
    if (!isText(s.id)) errors.push(`${where}: "id" is missing.`);
    else if (ids.has(s.id)) errors.push(`${where}: this id is used twice.`);
    ids.add(s.id);
    if (!isText(s.title)) errors.push(`${where}: "title" is missing.`);
    else if (s.title.length > 40)
      warnings.push(`${where}: long title (${s.title.length} characters).`);
    if (!categoryIds.includes(s.type))
      errors.push(
        `${where}: type "${s.type}" is not one of ${categoryIds.join(", ")}.`,
      );
    if (s.notes !== undefined && typeof s.notes !== "string")
      errors.push(`${where}: "notes" must be text.`);
    const items = [];
    if (s.at !== undefined) {
      const seconds = toSeconds(s.at);
      if (seconds === null)
        errors.push(`${where}: "at" must look like "12:34" or be seconds.`);
      else if (!source)
        errors.push(`${where}: "at" needs a "source" video on the outline.`);
      else
        items.push(
          media(
            linkAt(source.url, seconds),
            `${clock(seconds)} · ${source.title ?? "Video"}`,
          ),
        );
    }
    if (s.links !== undefined && !Array.isArray(s.links))
      errors.push(`${where}: "links" must be a list.`);
    else
      for (const l of s.links ?? []) {
        if (!isObj(l) || !isWebUrl(l.url)) {
          errors.push(`${where}: every link needs an http(s) "url".`);
          continue;
        }
        unknownKeys(l, "link", `${where} link`);
        items.push(media(l.url, isText(l.name) ? l.name : l.url));
      }
    steps.push({
      id: s.id,
      title: s.title,
      category: s.type,
      notes: s.notes ?? "",
      media: items,
    });
  });

  const links = [];
  const pairs = new Set();
  outline.connections.forEach((c, i) => {
    if (!isObj(c)) return errors.push(`Connection ${i + 1} must be an object.`);
    const where = `Connection ${i + 1} (${c.from} → ${c.to})`;
    unknownKeys(c, "connection", where);
    if (c.when !== undefined && typeof c.when !== "string")
      errors.push(`${where}: "when" must be text.`);
    else if ((c.when ?? "").length > 60)
      warnings.push(`${where}: "when" is long; aim for under 40 characters.`);
    for (const end of ["from", "to"])
      if (!ids.has(c[end]))
        errors.push(`${where}: no step has the id "${c[end]}".`);
    if (c.from === c.to)
      errors.push(`${where}: a step can't connect to itself.`);
    const pair = JSON.stringify([c.from, c.to]);
    if (pairs.has(pair))
      errors.push(
        `${where}: these steps are already connected this way. Combine the reactions in one "when".`,
      );
    pairs.add(pair);
    links.push({ from: c.from, to: c.to, label: c.when ?? "" });
  });

  const joined = new Set(links.flatMap((l) => [l.from, l.to]));
  if (steps.length > 1)
    for (const s of steps)
      if (!joined.has(s.id))
        warnings.push(`Step "${s.id}" isn't connected to anything.`);
  return { errors, warnings, steps, links };
}
