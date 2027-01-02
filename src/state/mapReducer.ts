import type {
  Connection,
  MediaItem,
  MindMap,
  Point,
  Step,
  Viewport,
} from "@/types";

/** Every edit to a single map. Pure, so it is easy to test and to add new actions. */
export type MapAction =
  | { type: "rename"; name: string }
  | { type: "addStep"; step: Step }
  | { type: "updateStep"; id: string; patch: Partial<Omit<Step, "id">> }
  | { type: "moveStep"; id: string; x: number; y: number }
  | { type: "deleteStep"; id: string }
  | { type: "addMedia"; stepId: string; media: MediaItem }
  | { type: "removeMedia"; stepId: string; mediaId: string }
  | { type: "connect"; connection: Connection }
  | {
      type: "updateConnection";
      id: string;
      patch: Partial<Pick<Connection, "label">>;
    }
  | { type: "reverseConnection"; id: string }
  | { type: "deleteConnection"; id: string }
  | { type: "addConnectionTarget"; id: string; to: string }
  | { type: "removeConnectionTarget"; id: string; to: string }
  | {
      type: "setConnectionWaypoint";
      id: string;
      to: string;
      point: Point | null;
    }
  | { type: "clear" }
  | { type: "setViewport"; vp: Viewport };

const mapStep = (m: MindMap, id: string, fn: (s: Step) => Step): MindMap => ({
  ...m,
  nodes: m.nodes.map((s) => (s.id === id ? fn(s) : s)),
});

const mapConnection = (
  m: MindMap,
  id: string,
  fn: (c: Connection) => Connection,
): MindMap => ({
  ...m,
  edges: m.edges.map((c) => (c.id === id ? fn(c) : c)),
});

/** Drops a destination's custom label position, e.g. once that destination is no longer part of the connection. */
const dropWaypoint = (c: Connection, to: string): Connection => {
  if (!c.waypoints?.[to]) return c;
  const rest = Object.fromEntries(
    Object.entries(c.waypoints).filter(([id]) => id !== to),
  );
  return { ...c, waypoints: Object.keys(rest).length ? rest : undefined };
};

/** True when a connection from → to can be added. */
export function canConnect(m: MindMap, from: string, to: string): boolean {
  if (from === to) return false;
  const ids = new Set(m.nodes.map((n) => n.id));
  if (!ids.has(from) || !ids.has(to)) return false;
  return !m.edges.some((e) => e.from === from && e.to.includes(to));
}

export function mapReducer(m: MindMap, a: MapAction): MindMap {
  switch (a.type) {
    case "rename":
      return { ...m, name: a.name };
    case "addStep":
      return { ...m, nodes: [...m.nodes, a.step] };
    case "updateStep":
      return mapStep(m, a.id, (s) => ({ ...s, ...a.patch }));
    case "moveStep":
      return mapStep(m, a.id, (s) => ({
        ...s,
        x: Math.round(a.x),
        y: Math.round(a.y),
      }));
    case "deleteStep":
      return {
        ...m,
        nodes: m.nodes.filter((s) => s.id !== a.id),
        edges: m.edges
          .filter((e) => e.from !== a.id)
          .map((e) =>
            dropWaypoint({ ...e, to: e.to.filter((t) => t !== a.id) }, a.id),
          )
          .filter((e) => e.to.length > 0),
      };
    case "addMedia":
      return mapStep(m, a.stepId, (s) => ({
        ...s,
        media: [...s.media, a.media],
      }));
    case "removeMedia":
      return mapStep(m, a.stepId, (s) => ({
        ...s,
        media: s.media.filter((x) => x.id !== a.mediaId),
      }));
    case "connect":
      return a.connection.to.length === 1 &&
        canConnect(m, a.connection.from, a.connection.to[0])
        ? { ...m, edges: [...m.edges, a.connection] }
        : m;
    case "updateConnection":
      return mapConnection(m, a.id, (c) => ({ ...c, ...a.patch }));
    case "reverseConnection":
      return mapConnection(m, a.id, (c) =>
        c.to.length === 1
          ? { ...c, from: c.to[0], to: [c.from], waypoints: undefined }
          : c,
      );
    case "deleteConnection":
      return { ...m, edges: m.edges.filter((c) => c.id !== a.id) };
    case "addConnectionTarget":
      return mapConnection(m, a.id, (c) =>
        canConnect(m, c.from, a.to) ? { ...c, to: [...c.to, a.to] } : c,
      );
    case "removeConnectionTarget":
      return {
        ...m,
        edges: m.edges
          .map((c) =>
            c.id === a.id
              ? dropWaypoint({ ...c, to: c.to.filter((t) => t !== a.to) }, a.to)
              : c,
          )
          .filter((c) => c.to.length > 0),
      };
    case "setConnectionWaypoint":
      return mapConnection(m, a.id, (c) => {
        if (!c.to.includes(a.to)) return c;
        return a.point
          ? { ...c, waypoints: { ...c.waypoints, [a.to]: a.point } }
          : dropWaypoint(c, a.to);
      });
    case "clear":
      return m.nodes.length || m.edges.length
        ? { ...m, nodes: [], edges: [] }
        : m;
    case "setViewport":
      return { ...m, vp: a.vp };
    default:
      return m;
  }
}
