import { CATEGORIES } from "@/config/categories";
import {
  IMPORT_MAX_BYTES,
  LOCAL_MEDIA_MAX_BYTES,
  MAX_ZOOM,
  MIN_ZOOM,
  SCHEMA_VERSION,
} from "@/config/constants";
import type {
  CategoryId,
  Connection,
  MediaItem,
  MediaType,
  MindMap,
  Point,
  Step,
  Viewport,
} from "@/types";
import { uid } from "./ids";
import { migrate } from "./mapFactory";

/** A failed import. The message is written for the user and already includes a suggestion. */
export class ImportError extends Error {}

const MAX_STEPS = 500;
const MAX_CONNECTIONS = 2000;
const MAX_TARGETS = 100;
const MAX_MEDIA_PER_STEP = 20;
const MAX_COORD = 1e6;
/** The largest string the upload pipeline can produce (1.5 MB of JPEG, base64-encoded). */
const MAX_INLINE_CHARS = Math.ceil((LOCAL_MEDIA_MAX_BYTES * 4) / 3) + 64;
const INLINE_JPEG_PREFIX = "data:image/jpeg;base64,";
/** "/9j/" is the base64 form of the JPEG signature bytes FF D8 FF. */
const INLINE_JPEG = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/;

const CATEGORY_IDS = new Set<string>(CATEGORIES.map((c) => c.id));
const MEDIA_TYPES = new Set<string>(["image", "video", "link"]);

const HINT_EXPORT =
  "Import a file exported with Download JSON, without editing it.";
const HINT_MEDIA =
  "Delete that media or use a link instead, then export the plan again.";

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isCoord = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= MAX_COORD;
const isText = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.length <= max;

function parseMedia(raw: unknown, where: string): MediaItem {
  if (
    !isObj(raw) ||
    !isText(raw.name, 300) ||
    !MEDIA_TYPES.has(raw.type as string)
  ) {
    throw new ImportError(
      `${where} has a media item that is not valid. ${HINT_MEDIA}`,
    );
  }
  const { name } = raw;
  const type = raw.type as MediaType;

  if (raw.kind === "upload") {
    const data = raw.dataUrl;
    if (
      typeof data !== "string" ||
      type !== "image" ||
      data.length > MAX_INLINE_CHARS ||
      !INLINE_JPEG.test(data) ||
      (data.length - INLINE_JPEG_PREFIX.length) % 4 !== 0
    ) {
      throw new ImportError(
        `${where} has an uploaded image that is too large or not in the format Mat Map saves. ${HINT_MEDIA}`,
      );
    }
    return { id: uid(), kind: "upload", type: "image", name, dataUrl: data };
  }

  if (raw.kind === "url" && isText(raw.url, 2048)) {
    let url: URL | null = null;
    try {
      url = new URL(raw.url);
    } catch {
      /* falls through to the error below */
    }
    if (url && (url.protocol === "https:" || url.protocol === "http:")) {
      return { id: uid(), kind: "url", type, name, url: url.href };
    }
  }
  throw new ImportError(
    `${where} has a link that is not a normal web address (http or https). Remove it or replace it with a regular link, then export the plan again.`,
  );
}

function parseSteps(rawNodes: unknown[], idMap: Map<string, string>): Step[] {
  return rawNodes.map((n, i) => {
    if (!isObj(n))
      throw new ImportError(`Step ${i + 1} is not valid. ${HINT_EXPORT}`);
    const where = `Step ${typeof n.title === "string" && n.title.trim() ? `"${n.title.trim().slice(0, 40)}"` : i + 1}`;
    if (!isText(n.id, 120) || !n.id || idMap.has(n.id))
      throw new ImportError(
        `${where} has a missing or duplicate id. ${HINT_EXPORT}`,
      );
    if (!isCoord(n.x) || !isCoord(n.y))
      throw new ImportError(`${where} has an invalid position. ${HINT_EXPORT}`);
    if (!isText(n.title, 200) || !isText(n.notes, 20000)) {
      throw new ImportError(
        `${where} has a title or notes that are missing or too long. Shorten the text, then export the plan again.`,
      );
    }
    if (typeof n.category !== "string" || !CATEGORY_IDS.has(n.category)) {
      throw new ImportError(
        `${where} has a step type Mat Map does not know. ${HINT_EXPORT}`,
      );
    }
    if (!Array.isArray(n.media))
      throw new ImportError(`${where} has invalid media. ${HINT_MEDIA}`);
    if (n.media.length > MAX_MEDIA_PER_STEP) {
      throw new ImportError(
        `${where} has more than ${MAX_MEDIA_PER_STEP} media items. Delete some, or use links instead, then export the plan again.`,
      );
    }
    const id = uid("n");
    idMap.set(n.id, id);
    return {
      id,
      x: Math.round(n.x),
      y: Math.round(n.y),
      title: n.title,
      category: n.category as CategoryId,
      notes: n.notes,
      media: n.media.map((m) => parseMedia(m, where)),
    };
  });
}

function parseConnections(
  rawEdges: unknown[],
  idMap: Map<string, string>,
): Connection[] {
  const seen = new Set<string>();
  return rawEdges.map((e, i) => {
    const where = `Connection ${i + 1}`;
    if (!isObj(e) || !isText(e.id, 120) || !e.id || seen.has(e.id))
      throw new ImportError(`${where} is not valid. ${HINT_EXPORT}`);
    seen.add(e.id);
    const from = typeof e.from === "string" ? idMap.get(e.from) : undefined;
    const rawTo = e.to;
    if (
      !from ||
      !Array.isArray(rawTo) ||
      rawTo.length === 0 ||
      rawTo.length > MAX_TARGETS
    ) {
      throw new ImportError(
        `${where} points to steps that are not in the plan. ${HINT_EXPORT}`,
      );
    }
    const to = new Set<string>();
    for (const t of rawTo) {
      const target = typeof t === "string" ? idMap.get(t) : undefined;
      if (!target || target === from)
        throw new ImportError(
          `${where} points to a step that is missing, or back to itself. ${HINT_EXPORT}`,
        );
      to.add(target);
    }
    const label = e.label === undefined ? "" : e.label;
    if (!isText(label, 500))
      throw new ImportError(
        `${where} has a trigger that is too long. Shorten it, then export the plan again.`,
      );

    const conn: Connection = { id: uid("e"), from, to: [...to], label };
    if (e.waypoints !== undefined) {
      if (!isObj(e.waypoints))
        throw new ImportError(
          `${where} has invalid bend points. ${HINT_EXPORT}`,
        );
      const waypoints: Record<string, Point> = {};
      for (const [oldTarget, p] of Object.entries(e.waypoints)) {
        const target = idMap.get(oldTarget);
        if (!target || !to.has(target)) continue;
        if (!isObj(p) || !isCoord(p.x) || !isCoord(p.y))
          throw new ImportError(
            `${where} has invalid bend points. ${HINT_EXPORT}`,
          );
        waypoints[target] = { x: p.x, y: p.y };
      }
      if (Object.keys(waypoints).length) conn.waypoints = waypoints;
    }
    return conn;
  });
}

function parseViewport(v: unknown): Viewport | null {
  if (!isObj(v) || !isCoord(v.x) || !isCoord(v.y)) return null;
  const k = v.k;
  if (
    typeof k !== "number" ||
    !Number.isFinite(k) ||
    k < MIN_ZOOM ||
    k > MAX_ZOOM
  )
    return null;
  return { x: v.x, y: v.y, k };
}

/** Validate the text of an exported plan and rebuild it as a brand-new map. Throws ImportError. */
export function parsePlan(text: string, now = Date.now()): MindMap {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ImportError(
      `That file could not be read as JSON. ${HINT_EXPORT}`,
    );
  }
  if (!isObj(raw) || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
    throw new ImportError(
      `That file does not look like a Mat Map plan. ${HINT_EXPORT}`,
    );
  }
  if (
    raw.v !== undefined &&
    (typeof raw.v !== "number" || !Number.isFinite(raw.v))
  ) {
    throw new ImportError(
      `That file does not look like a Mat Map plan. ${HINT_EXPORT}`,
    );
  }
  if (typeof raw.v === "number" && raw.v > SCHEMA_VERSION) {
    throw new ImportError(
      "This plan was saved by a newer version of Mat Map. Update the app, then try importing it again.",
    );
  }
  if (raw.nodes.length > MAX_STEPS) {
    throw new ImportError(
      `This plan has ${raw.nodes.length} steps and the limit is ${MAX_STEPS}. Delete steps or split it into smaller plans, then export it again.`,
    );
  }
  if (raw.edges.length > MAX_CONNECTIONS) {
    throw new ImportError(
      `This plan has ${raw.edges.length} connections and the limit is ${MAX_CONNECTIONS}. Delete some or split it into smaller plans, then export it again.`,
    );
  }

  // Older exports (single-target connections, PDF media) are upgraded before validating.
  let upgraded: MindMap | null = null;
  try {
    upgraded = migrate(raw);
  } catch {
    /* handled below */
  }
  if (!upgraded)
    throw new ImportError(
      `That file does not look like a Mat Map plan. ${HINT_EXPORT}`,
    );

  const idMap = new Map<string, string>();
  const nodes = parseSteps(upgraded.nodes as unknown[], idMap);
  const edges = parseConnections(upgraded.edges as unknown[], idMap);
  const name =
    typeof raw.name === "string" && raw.name.trim()
      ? raw.name.trim().slice(0, 120)
      : "Imported plan";

  return {
    id: uid("m"),
    v: SCHEMA_VERSION,
    name,
    createdAt: now,
    updatedAt: now,
    nodes,
    edges,
    vp: parseViewport(raw.vp),
  };
}

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () =>
      reject(
        new ImportError(
          "That file could not be read. Try choosing it again, or export the plan again.",
        ),
      );
    fr.readAsText(file);
  });
}

/** Check a chosen file is a JSON file within the size limit, then validate its contents. Throws ImportError. */
export async function importPlanFile(file: File): Promise<MindMap> {
  if (!/\.json$/i.test(file.name) && file.type !== "application/json") {
    throw new ImportError(
      "Only JSON files can be imported. Choose a plan exported with Download JSON (a .json file).",
    );
  }
  if (file.size > IMPORT_MAX_BYTES) {
    throw new ImportError(
      "That file is over 5 MB. Delete some uploaded images from the plan, or replace them with links, then export it again.",
    );
  }
  return parsePlan(await readText(file));
}
