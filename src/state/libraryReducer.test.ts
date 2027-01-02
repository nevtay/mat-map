import { createMap, createStep } from "@/lib/mapFactory";
import {
  currentMap,
  initialLibrary,
  libraryReducer,
  type LibraryState,
} from "./libraryReducer";

function loaded(): LibraryState {
  const a = createMap("A", 1);
  const b = createMap("B", 2);
  return libraryReducer(initialLibrary, {
    type: "load",
    maps: [a, b],
    currentId: a.id,
  });
}

describe("libraryReducer", () => {
  it("applies edits to the open map and stamps updatedAt", () => {
    const s = libraryReducer(loaded(), {
      type: "apply",
      action: { type: "rename", name: "Renamed" },
      now: 99,
    });
    expect(currentMap(s)).toMatchObject({ name: "Renamed", updatedAt: 99 });
    expect(s.past).toHaveLength(1);
  });

  it("undoes and redoes", () => {
    let s = libraryReducer(loaded(), {
      type: "apply",
      action: { type: "addStep", step: createStep(0, 0) },
    });
    s = libraryReducer(s, { type: "undo" });
    expect(currentMap(s)!.nodes).toHaveLength(0);
    s = libraryReducer(s, { type: "redo" });
    expect(currentMap(s)!.nodes).toHaveLength(1);
  });

  it("groups consecutive edits with the same key into one undo step", () => {
    let s = loaded();
    for (const name of ["A", "Ar", "Arm"])
      s = libraryReducer(s, {
        type: "apply",
        action: { type: "rename", name },
        history: { key: "rename" },
      });
    expect(s.past).toHaveLength(1);
    s = libraryReducer(s, { type: "endGroup" });
    s = libraryReducer(s, {
      type: "apply",
      action: { type: "rename", name: "Armbar" },
      history: { key: "rename" },
    });
    expect(s.past).toHaveLength(2);
  });

  it("drops the undo step when typing ends up where it began", () => {
    const type = (s: LibraryState, name: string) =>
      libraryReducer(s, {
        type: "apply",
        action: { type: "rename", name },
        history: { key: "rename" },
      });
    let s = type(type(loaded(), "Ax"), "A");
    expect(currentMap(s)!.name).toBe("A");
    expect(s.past).toHaveLength(0);
    // Typing again starts a fresh step.
    s = type(s, "Ay");
    expect(s.past).toHaveLength(1);
  });

  it("skips history for viewport changes", () => {
    const s = libraryReducer(loaded(), {
      type: "apply",
      action: { type: "setViewport", vp: { x: 1, y: 2, k: 1 } },
      history: "skip",
    });
    expect(s.past).toHaveLength(0);
    expect(currentMap(s)!.vp).toEqual({ x: 1, y: 2, k: 1 });
  });

  it("clears history when switching maps", () => {
    let s = libraryReducer(loaded(), {
      type: "apply",
      action: { type: "rename", name: "X" },
    });
    s = libraryReducer(s, { type: "open", id: s.maps[1].id });
    expect(s.past).toHaveLength(0);
    expect(currentMap(s)!.name).toBe("B");
  });

  it("opens the most recent remaining map after deleting the open one", () => {
    const s0 = loaded();
    const s = libraryReducer(s0, {
      type: "delete",
      id: s0.currentId!,
      fallback: createMap("Fallback"),
    });
    expect(s.maps).toHaveLength(1);
    expect(currentMap(s)!.name).toBe("B");
  });

  it("uses the fallback when the last map is deleted", () => {
    const only = createMap("Only");
    let s = libraryReducer(initialLibrary, {
      type: "load",
      maps: [only],
      currentId: only.id,
    });
    s = libraryReducer(s, {
      type: "delete",
      id: only.id,
      fallback: createMap("Fresh"),
    });
    expect(currentMap(s)!.name).toBe("Fresh");
  });

  it("renames a map that is not open without touching history", () => {
    const s0 = loaded();
    const s = libraryReducer(s0, {
      type: "renameOther",
      id: s0.maps[1].id,
      name: "Renamed B",
    });
    expect(s.maps[1].name).toBe("Renamed B");
    expect(s.past).toHaveLength(0);
  });
});
