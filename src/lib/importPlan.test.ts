import { IMPORT_MAX_BYTES, SCHEMA_VERSION } from "@/config/constants";
import { ImportError, importPlanFile, parsePlan } from "./importPlan";
import {
  createConnection,
  createExampleMap,
  createMap,
  createStep,
} from "./mapFactory";

const JPEG = "data:image/jpeg;base64,/9j/4AAQ";

/** A small valid plan as plain JSON data, ready to be tampered with. */
function plan() {
  const map = createMap("Half guard");
  const a = createStep(0, 0, { title: "Knee shield" });
  const b = createStep(300, 0, { title: "Underhook" });
  map.nodes = [a, b];
  map.edges = [createConnection(a.id, b.id, "they flatten me out")];
  return JSON.parse(JSON.stringify(map));
}

const parse = (data: unknown) => parsePlan(JSON.stringify(data));

function failure(data: unknown): ImportError {
  try {
    parse(data);
  } catch (e) {
    expect(e).toBeInstanceOf(ImportError);
    return e as ImportError;
  }
  throw new Error("expected the import to fail");
}

describe("parsePlan", () => {
  it("rebuilds an exported map with fresh ids and the current schema version", () => {
    const src = createExampleMap();
    const out = parse(src);
    expect(out.name).toBe(src.name);
    expect(out.v).toBe(SCHEMA_VERSION);
    expect(out.id).not.toBe(src.id);
    expect(out.nodes).toHaveLength(src.nodes.length);
    expect(out.edges).toHaveLength(src.edges.length);

    const oldIds = new Set([
      src.id,
      ...src.nodes.map((n) => n.id),
      ...src.edges.map((e) => e.id),
    ]);
    expect(out.nodes.some((n) => oldIds.has(n.id))).toBe(false);
    const nodeIds = new Set(out.nodes.map((n) => n.id));
    for (const e of out.edges) {
      expect(nodeIds.has(e.from)).toBe(true);
      e.to.forEach((t) => expect(nodeIds.has(t)).toBe(true));
    }
  });

  it("keeps waypoints, pointing at the new step ids", () => {
    const data = plan();
    const [a, b] = data.nodes;
    data.edges[0].waypoints = {
      [b.id]: { x: 120, y: -40 },
      ghost: { x: 1, y: 1 },
    };
    const out = parse(data);
    expect(out.edges[0].waypoints).toEqual({
      [out.nodes[1].id]: { x: 120, y: -40 },
    });
    expect(a.id).toBeTruthy();
  });

  it("accepts web links and uploaded JPEGs as media", () => {
    const data = plan();
    data.nodes[0].media = [
      {
        id: "m1",
        kind: "url",
        type: "video",
        name: "youtube.com/watch",
        url: "https://youtube.com/watch?v=x",
      },
      {
        id: "m2",
        kind: "upload",
        type: "image",
        name: "grip.jpg",
        dataUrl: JPEG,
      },
    ];
    const media = parse(data).nodes[0].media;
    expect(media.map((m) => m.kind)).toEqual(["url", "upload"]);
    expect(media[1].dataUrl).toBe(JPEG);
  });

  it("upgrades older exports: single-target connections and PDF links", () => {
    const data = plan();
    data.edges[0].to = data.edges[0].to[0];
    data.v = 1;
    data.nodes[0].media = [
      {
        id: "m1",
        kind: "url",
        type: "pdf",
        name: "notes.pdf",
        url: "https://example.com/notes.pdf",
      },
    ];
    const out = parse(data);
    expect(out.edges[0].to).toHaveLength(1);
    expect(out.nodes[0].media[0].type).toBe("link");
  });

  it("only copies known fields, dropping anything extra", () => {
    const data = plan();
    data.nodes[0].onclick = "alert(1)";
    data.evil = true;
    const out = parse(data) as unknown as Record<string, unknown>;
    expect(out.evil).toBeUndefined();
    expect(
      (out.nodes as Array<Record<string, unknown>>)[0].onclick,
    ).toBeUndefined();
  });

  it("falls back to a default name and drops an unusable viewport", () => {
    const data = plan();
    delete data.name;
    data.vp = { x: 0, y: 0, k: 99 };
    const out = parse(data);
    expect(out.name).toBe("Imported plan");
    expect(out.vp).toBeNull();
  });

  describe("rejects, with advice on what to do", () => {
    it("text that is not JSON", () => {
      expect(() => parsePlan("{not json")).toThrow(
        /could not be read as JSON.*Download JSON/,
      );
    });

    it("JSON that is not a plan", () => {
      for (const data of [
        [],
        "hello",
        42,
        null,
        {},
        { nodes: [] },
        { nodes: "x", edges: [] },
      ]) {
        expect(failure(data).message).toMatch(
          /does not look like a Mat Map plan.*Download JSON/,
        );
      }
    });

    it("a plan from a newer version", () => {
      expect(failure({ ...plan(), v: SCHEMA_VERSION + 1 }).message).toMatch(
        /newer version.*Update/,
      );
    });

    it("too many steps or connections", () => {
      const many = {
        ...plan(),
        nodes: Array.from({ length: 501 }, () => ({})),
      };
      expect(failure(many).message).toMatch(
        /501 steps.*split it into smaller plans/,
      );
      const edges = {
        ...plan(),
        edges: Array.from({ length: 2001 }, () => ({})),
      };
      expect(failure(edges).message).toMatch(/2001 connections/);
    });

    it("javascript:, data: and other non-web links", () => {
      for (const url of [
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "ftp://example.com/a",
        "not a url",
      ]) {
        const data = plan();
        data.nodes[0].media = [
          { id: "m", kind: "url", type: "link", name: "x", url },
        ];
        expect(failure(data).message).toMatch(
          /Step "Knee shield" has a link.*replace it with a regular link/,
        );
      }
    });

    it("inline images that are not uploaded JPEGs", () => {
      const bad = [
        "data:image/png;base64,iVBORw0KGgo=",
        "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
        "data:text/html;base64,PHNjcmlwdD4=",
        "data:image/jpeg;base64,AAAA",
        "data:image/jpeg;base64,/9j/4AA",
        "data:image/jpeg;base64,/9j/<script>",
        "https://example.com/a.jpg",
        "data:application/pdf;base64,JVBERi0=",
      ];
      for (const dataUrl of bad) {
        const data = plan();
        data.nodes[1].media = [
          { id: "m", kind: "upload", type: "image", name: "x.jpg", dataUrl },
        ];
        expect(failure(data).message).toMatch(
          /Step "Underhook" has an uploaded image.*Delete that media or use a link instead/,
        );
      }
    });

    it("an uploaded image that is too large", () => {
      const data = plan();
      data.nodes[0].media = [
        {
          id: "m",
          kind: "upload",
          type: "image",
          name: "x.jpg",
          dataUrl: "data:image/jpeg;base64,/9j/" + "A".repeat(2_200_000),
        },
      ];
      expect(failure(data).message).toMatch(/too large.*use a link instead/);
    });

    it("uploaded media that is not an image", () => {
      const data = plan();
      data.nodes[0].media = [
        {
          id: "m",
          kind: "upload",
          type: "video",
          name: "roll.mp4",
          dataUrl: JPEG,
        },
      ];
      expect(failure(data).message).toMatch(/uploaded image/);
    });

    it("too many media items on one step", () => {
      const data = plan();
      data.nodes[0].media = Array.from({ length: 21 }, (_, i) => ({
        id: `m${i}`,
        kind: "url",
        type: "link",
        name: "x",
        url: "https://example.com",
      }));
      expect(failure(data).message).toMatch(
        /more than 20 media items.*use links instead/,
      );
    });

    it("connections to steps that do not exist, or to themselves", () => {
      const dangling = plan();
      dangling.edges[0].to = ["nope"];
      expect(failure(dangling).message).toMatch(
        /Connection 1 points to a step that is missing/,
      );

      const selfLink = plan();
      selfLink.edges[0].to = [selfLink.nodes[0].id];
      selfLink.edges[0].from = selfLink.nodes[0].id;
      expect(failure(selfLink).message).toMatch(/back to itself/);

      const noFrom = plan();
      noFrom.edges[0].from = "nope";
      expect(failure(noFrom).message).toMatch(/Connection 1/);

      const empty = plan();
      empty.edges[0].to = [];
      expect(failure(empty).message).toMatch(/Connection 1/);
    });

    it("steps with duplicate ids, bad positions, unknown types or oversized text", () => {
      const dup = plan();
      dup.nodes[1].id = dup.nodes[0].id;
      expect(failure(dup).message).toMatch(/duplicate id/);

      const far = plan();
      far.nodes[0].x = 1e9;
      expect(failure(far).message).toMatch(/invalid position/);

      const text = plan();
      text.nodes[0].x = "10";
      expect(failure(text).message).toMatch(/invalid position/);

      const category = plan();
      category.nodes[0].category = "wizardry";
      expect(failure(category).message).toMatch(
        /step type Mat Map does not know/,
      );

      const long = plan();
      long.nodes[0].notes = "x".repeat(20001);
      expect(failure(long).message).toMatch(/too long.*Shorten the text/);
    });

    it("malformed step and connection entries", () => {
      const data = plan();
      data.nodes = [null];
      expect(failure(data).message).toMatch(
        /does not look like a Mat Map plan/,
      );
      data.nodes = [5];
      expect(failure(data).message).toMatch(
        /Step 1 has a missing or duplicate id/,
      );
      const edges = plan();
      edges.edges = [7];
      expect(failure(edges).message).toMatch(/Connection 1 is not valid/);
    });
  });
});

describe("importPlanFile", () => {
  const json = (data: unknown, name = "plan.json", type = "application/json") =>
    new File([JSON.stringify(data)], name, { type });

  it("imports a valid .json file", async () => {
    const out = await importPlanFile(json(plan()));
    expect(out.name).toBe("Half guard");
    expect(out.nodes).toHaveLength(2);
  });

  it("accepts a .json file the OS gave no mime type", async () => {
    await expect(
      importPlanFile(json(plan(), "plan.JSON", "")),
    ).resolves.toBeTruthy();
  });

  it("rejects anything that is not JSON, before reading it", async () => {
    await expect(
      importPlanFile(new File(["x"], "notes.txt", { type: "text/plain" })),
    ).rejects.toThrow(/Only JSON files.*Download JSON/);
    await expect(
      importPlanFile(new File(["x"], "map.png", { type: "image/png" })),
    ).rejects.toThrow(/Only JSON files/);
  });

  it("rejects files over 5 MB, suggesting fewer images or links", async () => {
    const big = new File(["x".repeat(IMPORT_MAX_BYTES + 1)], "big.json", {
      type: "application/json",
    });
    await expect(importPlanFile(big)).rejects.toThrow(
      /over 5 MB.*Delete some uploaded images.*links/,
    );
  });
});
