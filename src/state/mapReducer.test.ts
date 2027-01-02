import { createConnection, createMap, createStep } from "@/lib/mapFactory";
import type { MindMap } from "@/types";
import { canConnect, mapReducer } from "./mapReducer";

function twoSteps(): { map: MindMap; a: string; b: string } {
  const map = createMap();
  const sa = createStep(0, 0, { title: "A" });
  const sb = createStep(100, 0, { title: "B" });
  map.nodes = [sa, sb];
  return { map, a: sa.id, b: sb.id };
}

describe("mapReducer", () => {
  it("renames", () => {
    expect(
      mapReducer(createMap(), { type: "rename", name: "De la Riva" }).name,
    ).toBe("De la Riva");
  });

  it("adds, updates and moves steps without mutating the input", () => {
    const { map, a } = twoSteps();
    const next = mapReducer(map, {
      type: "updateStep",
      id: a,
      patch: { title: "Closed guard", category: "guard" },
    });
    expect(next.nodes[0]).toMatchObject({
      title: "Closed guard",
      category: "guard",
    });
    expect(map.nodes[0].title).toBe("A");
    expect(
      mapReducer(next, { type: "moveStep", id: a, x: 10.4, y: 20.6 }).nodes[0],
    ).toMatchObject({ x: 10, y: 21 });
  });

  it("deleting a step removes its connections", () => {
    const { map, a, b } = twoSteps();
    const linked = mapReducer(map, {
      type: "connect",
      connection: createConnection(a, b),
    });
    const next = mapReducer(linked, { type: "deleteStep", id: a });
    expect(next.nodes.map((n) => n.id)).toEqual([b]);
    expect(next.edges).toEqual([]);
  });

  it("refuses self, duplicate and dangling connections", () => {
    const { map, a, b } = twoSteps();
    expect(canConnect(map, a, a)).toBe(false);
    expect(canConnect(map, a, "missing")).toBe(false);
    const linked = mapReducer(map, {
      type: "connect",
      connection: createConnection(a, b),
    });
    expect(
      mapReducer(linked, {
        type: "connect",
        connection: createConnection(a, b),
      }),
    ).toBe(linked);
    expect(canConnect(linked, b, a)).toBe(true);
  });

  it("labels, reverses and deletes connections", () => {
    const { map, a, b } = twoSteps();
    const c = createConnection(a, b);
    let m = mapReducer(map, { type: "connect", connection: c });
    m = mapReducer(m, {
      type: "updateConnection",
      id: c.id,
      patch: { label: "they post" },
    });
    m = mapReducer(m, { type: "reverseConnection", id: c.id });
    expect(m.edges[0]).toMatchObject({ from: b, to: [a], label: "they post" });
    expect(mapReducer(m, { type: "deleteConnection", id: c.id }).edges).toEqual(
      [],
    );
  });

  it("adds and removes connection targets, deleting the edge once empty", () => {
    const map = createMap();
    const sa = createStep(0, 0, { title: "A" });
    const sb = createStep(100, 0, { title: "B" });
    const sc = createStep(200, 0, { title: "C" });
    map.nodes = [sa, sb, sc];
    const c = createConnection(sa.id, sb.id);
    let m = mapReducer(map, { type: "connect", connection: c });
    m = mapReducer(m, { type: "addConnectionTarget", id: c.id, to: sc.id });
    expect(m.edges[0].to).toEqual([sb.id, sc.id]);
    m = mapReducer(m, { type: "removeConnectionTarget", id: c.id, to: sb.id });
    expect(m.edges[0].to).toEqual([sc.id]);
    m = mapReducer(m, { type: "removeConnectionTarget", id: c.id, to: sc.id });
    expect(m.edges).toEqual([]);
  });

  it("sets and clears a per-destination connection waypoint", () => {
    const map = createMap();
    const sa = createStep(0, 0, { title: "A" });
    const sb = createStep(100, 0, { title: "B" });
    const sc = createStep(200, 0, { title: "C" });
    map.nodes = [sa, sb, sc];
    const c = createConnection(sa.id, sb.id);
    let m = mapReducer(map, { type: "connect", connection: c });
    m = mapReducer(m, { type: "addConnectionTarget", id: c.id, to: sc.id });

    const point = { x: 42, y: -17 };
    m = mapReducer(m, {
      type: "setConnectionWaypoint",
      id: c.id,
      to: sb.id,
      point,
    });
    expect(m.edges[0].waypoints).toEqual({ [sb.id]: point });

    // Ignored for a step that isn't actually a destination of this connection.
    expect(
      mapReducer(m, {
        type: "setConnectionWaypoint",
        id: c.id,
        to: sa.id,
        point,
      }),
    ).toEqual(m);

    m = mapReducer(m, {
      type: "setConnectionWaypoint",
      id: c.id,
      to: sb.id,
      point: null,
    });
    expect(m.edges[0].waypoints).toBeUndefined();
  });

  it("drops a waypoint when its destination is removed or the step is deleted", () => {
    const map = createMap();
    const sa = createStep(0, 0, { title: "A" });
    const sb = createStep(100, 0, { title: "B" });
    const sc = createStep(200, 0, { title: "C" });
    map.nodes = [sa, sb, sc];
    const c = createConnection(sa.id, sb.id);
    let m = mapReducer(map, { type: "connect", connection: c });
    m = mapReducer(m, { type: "addConnectionTarget", id: c.id, to: sc.id });
    m = mapReducer(m, {
      type: "setConnectionWaypoint",
      id: c.id,
      to: sb.id,
      point: { x: 1, y: 2 },
    });
    m = mapReducer(m, {
      type: "setConnectionWaypoint",
      id: c.id,
      to: sc.id,
      point: { x: 3, y: 4 },
    });

    m = mapReducer(m, { type: "removeConnectionTarget", id: c.id, to: sb.id });
    expect(m.edges[0].waypoints).toEqual({ [sc.id]: { x: 3, y: 4 } });

    m = mapReducer(m, { type: "deleteStep", id: sc.id });
    expect(m.edges).toEqual([]);
  });

  it("clears waypoints on reverse since the destination keys no longer apply", () => {
    const { map, a, b } = twoSteps();
    const c = createConnection(a, b);
    let m = mapReducer(map, { type: "connect", connection: c });
    m = mapReducer(m, {
      type: "setConnectionWaypoint",
      id: c.id,
      to: b,
      point: { x: 5, y: 6 },
    });
    m = mapReducer(m, { type: "reverseConnection", id: c.id });
    expect(m.edges[0].waypoints).toBeUndefined();
  });

  it("does not reverse or duplicate a multi-target connection", () => {
    const map = createMap();
    const sa = createStep(0, 0, { title: "A" });
    const sb = createStep(100, 0, { title: "B" });
    const sc = createStep(200, 0, { title: "C" });
    map.nodes = [sa, sb, sc];
    const c = createConnection(sa.id, sb.id);
    let m = mapReducer(map, { type: "connect", connection: c });
    m = mapReducer(m, { type: "addConnectionTarget", id: c.id, to: sc.id });
    expect(
      mapReducer(m, { type: "addConnectionTarget", id: c.id, to: sb.id })
        .edges[0].to,
    ).toEqual([sb.id, sc.id]);
    expect(
      mapReducer(m, { type: "reverseConnection", id: c.id }).edges[0],
    ).toMatchObject({ from: sa.id, to: [sb.id, sc.id] });
  });

  it("deleting a step prunes it from a multi-target connection without dropping the rest", () => {
    const map = createMap();
    const sa = createStep(0, 0, { title: "A" });
    const sb = createStep(100, 0, { title: "B" });
    const sc = createStep(200, 0, { title: "C" });
    map.nodes = [sa, sb, sc];
    const c = createConnection(sa.id, sb.id);
    let m = mapReducer(map, { type: "connect", connection: c });
    m = mapReducer(m, { type: "addConnectionTarget", id: c.id, to: sc.id });
    m = mapReducer(m, { type: "deleteStep", id: sb.id });
    expect(m.edges).toHaveLength(1);
    expect(m.edges[0].to).toEqual([sc.id]);
    expect(mapReducer(m, { type: "deleteStep", id: sc.id }).edges).toEqual([]);
  });

  it("clears every step and connection, and is a no-op on an empty map", () => {
    const { map, a, b } = twoSteps();
    const linked = mapReducer(map, {
      type: "connect",
      connection: createConnection(a, b),
    });
    const cleared = mapReducer(linked, { type: "clear" });
    expect(cleared.nodes).toEqual([]);
    expect(cleared.edges).toEqual([]);
    expect(linked.nodes).toHaveLength(2);
    expect(mapReducer(cleared, { type: "clear" })).toBe(cleared);
  });

  it("adds and removes media", () => {
    const { map, a } = twoSteps();
    const media = {
      id: "x",
      kind: "url" as const,
      type: "link" as const,
      name: "site",
      url: "https://a.com",
    };
    const added = mapReducer(map, { type: "addMedia", stepId: a, media });
    expect(added.nodes[0].media).toEqual([media]);
    expect(
      mapReducer(added, { type: "removeMedia", stepId: a, mediaId: "x" })
        .nodes[0].media,
    ).toEqual([]);
  });
});
