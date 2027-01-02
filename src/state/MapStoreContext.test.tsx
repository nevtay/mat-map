import { act, renderHook, waitFor } from "@testing-library/react";
import { createStep } from "@/lib/mapFactory";
import { MemoryAdapter } from "@/test/renderWithProviders";
import { MapStoreProvider, useMapStore } from "./MapStoreContext";

describe("MapStore in view mode", () => {
  afterEach(() => localStorage.clear());

  it("refuses every change to a map except where you're looking", async () => {
    const adapter = new MemoryAdapter();
    const { result } = renderHook(() => useMapStore(), {
      wrapper: ({ children }) => (
        <MapStoreProvider adapter={adapter}>{children}</MapStoreProvider>
      ),
    });
    await waitFor(() => expect(result.current.loaded).toBe(true));
    act(() =>
      result.current.apply({ type: "addStep", step: createStep(0, 0) }),
    );
    act(() => result.current.setViewOnly(true));
    const { map, maps } = result.current;
    expect(result.current.canUndo).toBe(false);

    act(() => {
      const store = result.current;
      store.apply({ type: "clear" });
      store.apply({ type: "rename", name: "Changed" });
      store.undo();
      store.renameMap(map!.id, "Changed");
      store.duplicateMap(map!.id);
      store.deleteMap(map!.id);
      store.addExample();
      store.createMap();
    });
    expect(result.current.maps).toEqual(maps);
    await expect(result.current.importMap(map!)).rejects.toThrow("View mode");

    act(() =>
      result.current.apply(
        { type: "setViewport", vp: { x: 5, y: 5, k: 1 } },
        "skip",
      ),
    );
    expect(result.current.map!.vp).toEqual({ x: 5, y: 5, k: 1 });
  });
});
