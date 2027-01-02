import { SCHEMA_VERSION } from "@/config/constants";
import type { CategoryId, Connection, MindMap, Step } from "@/types";
import { uid } from "./ids";

export function createMap(name = "Untitled map", now = Date.now()): MindMap {
  return {
    id: uid("m"),
    v: SCHEMA_VERSION,
    name,
    createdAt: now,
    updatedAt: now,
    nodes: [],
    edges: [],
    vp: null,
  };
}

export function createStep(
  x: number,
  y: number,
  patch: Partial<Omit<Step, "id">> = {},
): Step {
  return {
    id: uid("n"),
    x: Math.round(x),
    y: Math.round(y),
    title: "New step",
    category: "position",
    notes: "",
    media: [],
    ...patch,
  };
}

/** The same step at a new position, with fresh ids. Its connections are not part of it. */
export function copyStep(step: Step, x: number, y: number): Step {
  return {
    ...step,
    id: uid("n"),
    x: Math.round(x),
    y: Math.round(y),
    media: step.media.map((m) => ({ ...m, id: uid() })),
  };
}

export function createConnection(
  from: string,
  to: string | string[],
  label = "",
): Connection {
  return { id: uid("e"), from, to: Array.isArray(to) ? to : [to], label };
}

/** Deep copy with fresh ids for the map, steps, connections and media. */
export function cloneMap(
  src: MindMap,
  name: string,
  now = Date.now(),
): MindMap {
  const ids = new Map<string, string>();
  const nodes = src.nodes.map((n) => {
    const id = uid("n");
    ids.set(n.id, id);
    return { ...n, id, media: n.media.map((m) => ({ ...m, id: uid() })) };
  });
  const edges = src.edges
    .filter((e) => ids.has(e.from))
    .map((e) => ({
      ...e,
      id: uid("e"),
      from: ids.get(e.from)!,
      to: e.to.filter((t) => ids.has(t)).map((t) => ids.get(t)!),
      waypoints: undefined,
    }))
    .filter((e) => e.to.length > 0);
  return {
    ...src,
    id: uid("m"),
    name,
    createdAt: now,
    updatedAt: now,
    nodes,
    edges,
    vp: src.vp ? { ...src.vp } : null,
  };
}

/** Upgrade maps saved by older versions. Add a step per schema bump. */
export function migrate(raw: unknown): MindMap | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Partial<MindMap>;
  if (!m.id) return null;
  return {
    id: m.id,
    v: SCHEMA_VERSION,
    name: m.name ?? "Untitled map",
    createdAt: m.createdAt ?? Date.now(),
    updatedAt: m.updatedAt ?? Date.now(),
    // v3 removed PDF as a media type; legacy PDF items become plain links so their cards still render.
    nodes: (m.nodes ?? []).map((n) => ({
      ...n,
      notes: n.notes ?? "",
      media: (n.media ?? []).map((item) =>
        (item.type as string) === "pdf"
          ? { ...item, type: "link" as const }
          : item,
      ),
    })),
    edges: (m.edges ?? []).map((e) => ({
      ...e,
      to: Array.isArray(e.to) ? e.to : [e.to as unknown as string],
    })),
    vp: m.vp ?? null,
  };
}

/** Starter map shown to new users. */
export function createExampleMap(): MindMap {
  const map = createMap("Closed guard chain (example)");
  const steps: Array<[string, number, number, string, CategoryId, string]> = [
    [
      "cg",
      0,
      0,
      "Closed guard",
      "guard",
      "Feet locked high on the back. Control one sleeve and the collar before attacking.",
    ],
    [
      "bp",
      340,
      -220,
      "Break posture",
      "transition",
      "Pull knees to chest and collar down. Keep their head below their hips.",
    ],
    [
      "hb",
      -30,
      270,
      "Hip bump sweep",
      "sweep",
      "When they posture up: sit up on the elbow, post the hand, and bump hips into their chest.",
    ],
    [
      "ss",
      -360,
      90,
      "Scissor sweep",
      "sweep",
      "Shin across the belt line, sleeve + collar grip. Chop the far leg.",
    ],
    [
      "ab",
      700,
      -290,
      "Armbar",
      "sub",
      "Angle out first: foot on the hip, head toward their knee. Pinch knees before extending.",
    ],
    [
      "tr",
      700,
      -30,
      "Triangle",
      "sub",
      "One arm in, one out. Cut the angle, grab the shin, then lock the figure-four.",
    ],
    [
      "om",
      1020,
      200,
      "Omoplata",
      "sub",
      "Backup when they posture out of the triangle. Sit up and hold the belt before finishing.",
    ],
    [
      "mt",
      -30,
      530,
      "Mount",
      "position",
      "Land high, low knees. Settle before chasing anything.",
    ],
  ];
  const ids: Record<string, string> = {};
  map.nodes = steps.map(([key, x, y, title, category, notes]) => {
    const s = createStep(x, y, { title, category, notes });
    ids[key] = s.id;
    return s;
  });
  const link = (a: string, b: string, label = "") =>
    createConnection(ids[a], ids[b], label);
  map.edges = [
    link("cg", "bp", "they posture"),
    link("cg", "hb", "they sit back up"),
    link("cg", "ss", "they stand"),
    link("bp", "ab", "arm crosses centre"),
    link("bp", "tr", "one arm inside"),
    link("ab", "tr", "they pull the arm out"),
    link("tr", "om", "they posture out"),
    link("hb", "mt"),
    link("ss", "mt"),
    link("hb", "ab", "they post the arm"),
  ];
  return map;
}
