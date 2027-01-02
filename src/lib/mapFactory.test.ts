import { SCHEMA_VERSION } from "@/config/constants";
import {
  cloneMap,
  createExampleMap,
  createMap,
  createStep,
  migrate,
} from "./mapFactory";

describe("mapFactory", () => {
  it("creates an empty map with the current schema", () => {
    const m = createMap("Half guard", 1000);
    expect(m).toMatchObject({
      name: "Half guard",
      v: SCHEMA_VERSION,
      createdAt: 1000,
      nodes: [],
      edges: [],
      vp: null,
    });
  });

  it("rounds step coordinates", () => {
    expect(createStep(10.6, -3.2)).toMatchObject({
      x: 11,
      y: -3,
      title: "New step",
      category: "position",
    });
  });

  it("builds a connected example map", () => {
    const m = createExampleMap();
    const ids = new Set(m.nodes.map((n) => n.id));
    expect(m.nodes.length).toBeGreaterThan(5);
    expect(
      m.edges.every((e) => ids.has(e.from) && e.to.every((id) => ids.has(id))),
    ).toBe(true);
  });

  it("clones with fresh ids and remapped connections", () => {
    const src = createExampleMap();
    const copy = cloneMap(src, "Copy");
    expect(copy.id).not.toBe(src.id);
    expect(copy.name).toBe("Copy");
    const srcIds = new Set(src.nodes.map((n) => n.id));
    const copyIds = new Set(copy.nodes.map((n) => n.id));
    expect(copy.nodes.some((n) => srcIds.has(n.id))).toBe(false);
    expect(
      copy.edges.every(
        (e) => copyIds.has(e.from) && e.to.every((id) => copyIds.has(id)),
      ),
    ).toBe(true);
    expect(copy.edges).toHaveLength(src.edges.length);
  });

  it("migrates partial records and rejects junk", () => {
    expect(migrate(null)).toBeNull();
    expect(migrate({ name: "no id" })).toBeNull();
    const m = migrate({
      id: "m1",
      nodes: [{ id: "n1", x: 0, y: 0, title: "A", category: "guard" }],
    });
    expect(m?.nodes[0]).toMatchObject({ notes: "", media: [] });
    expect(m?.edges).toEqual([]);
  });

  it("migrates legacy single-target connections into arrays", () => {
    const m = migrate({
      id: "m1",
      nodes: [],
      edges: [{ id: "e1", from: "a", to: "b", label: "" }],
    });
    expect(m?.edges[0]).toMatchObject({ to: ["b"] });
  });

  it("turns legacy PDF media into links and stamps the current schema version", () => {
    const m = migrate({
      id: "m1",
      v: 2,
      nodes: [
        {
          id: "n1",
          x: 0,
          y: 0,
          title: "A",
          category: "guard",
          media: [
            {
              id: "p1",
              kind: "url",
              type: "pdf",
              name: "notes.pdf",
              url: "https://example.com/notes.pdf",
            },
            {
              id: "i1",
              kind: "url",
              type: "image",
              name: "grip.jpg",
              url: "https://example.com/grip.jpg",
            },
          ],
        },
      ],
    });
    expect(m?.v).toBe(SCHEMA_VERSION);
    expect(m?.nodes[0].media).toEqual([
      expect.objectContaining({
        id: "p1",
        type: "link",
        url: "https://example.com/notes.pdf",
      }),
      expect.objectContaining({ id: "i1", type: "image" }),
    ]);
  });
});
