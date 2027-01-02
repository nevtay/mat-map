import { changedPoint } from "./changedPoint";
import { createConnection, createMap, createStep } from "./mapFactory";
import { mapReducer } from "@/state/mapReducer";

const sizeOf = () => ({ w: 100, h: 50 });

const setup = () => {
  const m = createMap("m");
  const a = createStep(0, 0);
  const b = createStep(400, 0);
  const edge = createConnection(a.id, b.id);
  m.nodes = [a, b];
  m.edges = [edge];
  return { m, a, b, edge };
};

describe("changedPoint", () => {
  it("is where a moved step ends up", () => {
    const { m, a } = setup();
    const moved = mapReducer(m, { type: "moveStep", id: a.id, x: 50, y: 90 });
    expect(changedPoint(m, moved, sizeOf)).toEqual({ x: 50, y: 90 });
  });

  it("is where a removed step used to be", () => {
    const { m, b } = setup();
    const without = mapReducer(m, { type: "deleteStep", id: b.id });
    expect(changedPoint(m, without, sizeOf)).toEqual({ x: 400, y: 0 });
  });

  it("is the middle of a connection when only that changed", () => {
    const { m, edge } = setup();
    const without = mapReducer(m, { type: "deleteConnection", id: edge.id });
    expect(changedPoint(m, without, sizeOf)).toEqual({ x: 200, y: 0 });
    expect(changedPoint(without, m, sizeOf)).toEqual({ x: 200, y: 0 });
  });

  it("is the bend point of a dragged connection", () => {
    const { m, b, edge } = setup();
    const bent = mapReducer(m, {
      type: "setConnectionWaypoint",
      id: edge.id,
      to: b.id,
      point: { x: 200, y: 120 },
    });
    expect(changedPoint(m, bent, sizeOf)).toEqual({ x: 200, y: 120 });
  });

  it("is nowhere when only the name changed", () => {
    const { m } = setup();
    const renamed = mapReducer(m, { type: "rename", name: "n" });
    expect(changedPoint(m, renamed, sizeOf)).toBeNull();
  });
});
