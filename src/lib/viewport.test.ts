import { MAX_ZOOM, MIN_ZOOM } from "@/config/constants";
import {
  anyStepVisible,
  backToSteps,
  fitViewport,
  screenToWorld,
  zoomAround,
} from "./viewport";
import { createStep } from "./mapFactory";

describe("viewport helpers", () => {
  it("keeps the zoom anchor fixed on screen", () => {
    const vp = { x: 100, y: 50, k: 1 };
    const at = { x: 300, y: 200 };
    const before = screenToWorld(vp, at);
    const after = screenToWorld(zoomAround(vp, 2, at), at);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("clamps zoom to the allowed range", () => {
    expect(zoomAround({ x: 0, y: 0, k: 1 }, 99, { x: 0, y: 0 }).k).toBe(
      MAX_ZOOM,
    );
    expect(zoomAround({ x: 0, y: 0, k: 1 }, 0.001, { x: 0, y: 0 }).k).toBe(
      MIN_ZOOM,
    );
  });

  it("centres an empty map at 100%", () => {
    expect(fitViewport(null, 800, 600)).toEqual({ x: 400, y: 300, k: 1 });
  });

  it("fits a map horizontally centred and never above 120%", () => {
    const vp = fitViewport({ x0: -100, y0: -50, x1: 100, y1: 50 }, 1200, 900);
    expect(vp.k).toBe(1.2);
    expect(vp.x).toBe(600);
  });
});

describe("finding the way back to the steps", () => {
  const sizeOf = () => ({ w: 100, h: 50 });
  const home = { x: 0, y: 0, k: 1 };
  const nodes = [createStep(200, 200)];

  it("knows whether any step is on screen", () => {
    expect(anyStepVisible(nodes, sizeOf, home, 800, 600)).toBe(true);
    const away = { x: -5000, y: 0, k: 1 };
    expect(anyStepVisible(nodes, sizeOf, away, 800, 600)).toBe(false);
    // Hidden behind the top bar doesn't count.
    const under = { x: 0, y: -170, k: 1 };
    expect(anyStepVisible(nodes, sizeOf, under, 800, 600)).toBe(false);
  });

  it("fits the map when that shows it", () => {
    const vp = backToSteps(nodes, sizeOf, { x: -5000, y: 0, k: 1 }, 800, 600);
    expect(anyStepVisible(nodes, sizeOf, vp, 800, 600)).toBe(true);
  });

  it("goes to the nearest step when the map is too spread out to fit", () => {
    const apart = [createStep(0, 0), createStep(20000, 0)];
    const nearSecond = { x: -18000, y: 0, k: 1 };
    const vp = backToSteps(apart, sizeOf, nearSecond, 800, 600);
    expect(vp).toEqual({ x: -19600, y: 300, k: 1 });
  });
});
