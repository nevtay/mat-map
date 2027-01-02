import { borderPoint, edgeGeometry, mapBounds } from "./geometry";

const size = { w: 100, h: 50 };

describe("borderPoint", () => {
  it("lands on the padded right edge when pointing right", () => {
    expect(borderPoint({ x: 0, y: 0 }, size, { x: 500, y: 0 })).toEqual({
      x: 58,
      y: 0,
    });
  });

  it("lands on the padded bottom edge when pointing down", () => {
    expect(borderPoint({ x: 0, y: 0 }, size, { x: 0, y: 500 })).toEqual({
      x: 0,
      y: 33,
    });
  });

  it("returns the centre when both points coincide", () => {
    expect(borderPoint({ x: 3, y: 4 }, size, { x: 3, y: 4 })).toEqual({
      x: 3,
      y: 4,
    });
  });
});

describe("edgeGeometry", () => {
  it("runs between the facing edges and bends horizontally for side-by-side steps", () => {
    const g = edgeGeometry({ x: 0, y: 0 }, size, { x: 400, y: 0 }, size);
    expect(g.p1.x).toBeCloseTo(58);
    expect(g.p2.x).toBeCloseTo(342);
    expect(g.c1.y).toBe(0);
    expect(g.mid.x).toBeCloseTo(200);
    expect(g.mid.y).toBe(0);
    expect(g.d.startsWith("M")).toBe(true);
  });

  it("bends through a custom waypoint and reports it as the midpoint", () => {
    const waypoint = { x: 150, y: -300 };
    const g = edgeGeometry(
      { x: 0, y: 0 },
      size,
      { x: 400, y: 0 },
      size,
      waypoint,
    );
    expect(g.mid).toEqual(waypoint);
    expect(g.p1).not.toEqual({ x: 58, y: 0 });
    expect(g.d.startsWith("M")).toBe(true);
  });
});

describe("mapBounds", () => {
  it("is null for an empty map", () => {
    expect(mapBounds([], () => size)).toBeNull();
  });

  it("covers every card", () => {
    const nodes = [
      { id: "a", x: 0, y: 0 },
      { id: "b", x: 200, y: 100 },
    ].map((n) => ({
      ...n,
      title: "",
      category: "position" as const,
      notes: "",
      media: [],
    }));
    expect(mapBounds(nodes, () => size)).toEqual({
      x0: -50,
      y0: -25,
      x1: 250,
      y1: 125,
    });
  });
});
