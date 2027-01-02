import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SAVE_DEBOUNCE_MS } from "@/config/constants";
import { ExportTooLargeError, renderMapToPng } from "@/lib/exportPng";
import { createMap, createStep } from "@/lib/mapFactory";
import { MemoryAdapter, renderWithProviders } from "@/test/renderWithProviders";
import { StorageFullError } from "@/storage/StorageAdapter";
import { App } from "./App";

// Keep the real ExportTooLargeError; only the drawing is replaced.
jest.mock("@/lib/exportPng", () => ({
  ...jest.requireActual("@/lib/exportPng"),
  renderMapToPng: jest.fn(),
}));
const mockRenderMapToPng = renderMapToPng as jest.MockedFunction<
  typeof renderMapToPng
>;

const renderApp = async (adapter = new MemoryAdapter()) => {
  const utils = renderWithProviders(<App />, { adapter });
  await screen.findByLabelText("Map name");
  return utils;
};

/** Click a step card (pointer events drive selection on the canvas). */
const clickStep = (name: string) => {
  const card = screen.getByRole("button", { name });
  fireEvent.pointerDown(card, { pointerId: 1, clientX: 10, clientY: 10 });
  fireEvent.pointerUp(card, { pointerId: 1, clientX: 10, clientY: 10 });
};

describe("App", () => {
  it("opens the example map for a new user", async () => {
    await renderApp();
    expect(screen.getByLabelText("Map name")).toHaveValue(
      "Closed guard chain (example)",
    );
    expect(screen.getByRole("button", { name: "Armbar" })).toBeInTheDocument();
  });

  it("loads saved maps instead of the example", async () => {
    const m = createMap("Half guard");
    m.nodes = [createStep(0, 0, { title: "Knee shield" })];
    await renderApp(new MemoryAdapter([m]));
    expect(screen.getByLabelText("Map name")).toHaveValue("Half guard");
    expect(
      screen.getByRole("button", { name: "Knee shield" }),
    ).toBeInTheDocument();
  });

  it("renames the map and saves it", async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const { adapter } = await renderApp();
    const input = screen.getByLabelText("Map name");
    await user.clear(input);
    await user.type(input, "Butterfly guard");
    await act(async () => {
      jest.advanceTimersByTime(SAVE_DEBOUNCE_MS + 50);
    });
    const saved = [...(adapter as MemoryAdapter).saved.values()];
    expect(saved.some((m) => m.name === "Butterfly guard")).toBe(true);
    jest.useRealTimers();
  });

  it("adds a step and edits its notes in the panel", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Add step" }));
    const panel = screen.getByRole("complementary", { name: "Details" });
    const title = within(panel).getByLabelText("Step name");
    await userEvent.clear(title);
    await userEvent.type(title, "Kimura");
    await userEvent.type(
      within(panel).getByLabelText("Notes"),
      "Figure-four grip",
    );
    expect(screen.getByRole("button", { name: "Kimura" })).toHaveTextContent(
      "Notes",
    );
  });

  it("selecting a step shows its notes and connections", async () => {
    await renderApp();
    clickStep("Triangle");
    const panel = screen.getByRole("complementary", { name: "Details" });
    expect(within(panel).getByLabelText("Step name")).toHaveValue("Triangle");
    expect(within(panel).getByText("Omoplata")).toBeInTheDocument();
  });

  it("connects two steps with tap-to-connect and labels the connection", async () => {
    await renderApp();
    clickStep("Mount");
    await userEvent.click(screen.getByRole("button", { name: "Connect to…" }));
    expect(screen.getByText("Tap the step to connect to")).toBeInTheDocument();
    clickStep("Armbar");
    const panel = screen.getByRole("complementary", { name: "Details" });
    expect(within(panel).getByText("Connection")).toBeInTheDocument();
    await userEvent.type(
      within(panel).getByLabelText("Connection label"),
      "they push",
    );
    const canvas = screen.getByTestId("canvas");
    expect(await within(canvas).findByText("they push")).toBeInTheDocument();
  });

  it("opens the image viewer over the whole app, not inside the details panel", async () => {
    await renderApp();
    clickStep("Mount");
    const panel = screen.getByRole("complementary", { name: "Details" });
    await userEvent.upload(
      within(panel).getByTestId("file-input"),
      new File(["x"], "grip.png", { type: "image/png" }),
    );
    await userEvent.click(
      await within(panel).findByRole("button", { name: "View grip.png" }),
    );
    expect(panel).not.toContainElement(screen.getByRole("dialog"));
  });

  it("marks messages green when something worked and red when it did not", async () => {
    await renderApp();
    clickStep("Mount");
    const panel = screen.getByRole("complementary", { name: "Details" });
    await userEvent.type(
      within(panel).getByLabelText("Media link"),
      "not a link{Enter}",
    );
    expect(screen.getByRole("status")).toHaveAttribute("data-tone", "error");

    await userEvent.click(screen.getByRole("button", { name: "Clear map" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Clear everything" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Map cleared");
    expect(screen.getByRole("status")).toHaveAttribute("data-tone", "success");
  });

  describe("deleting a connection", () => {
    /** Connects Mount to Armbar, which also selects the new connection. */
    const connectMountToArmbar = async () => {
      clickStep("Mount");
      await userEvent.click(
        screen.getByRole("button", { name: "Connect to…" }),
      );
      clickStep("Armbar");
      return screen.getByRole("complementary", { name: "Details" });
    };
    const edges = () =>
      screen.getByTestId("canvas").querySelectorAll("[data-edge]").length;

    it("deletes straight away from the panel button, says so, and undoes it", async () => {
      await renderApp();
      const before = edges();
      const panel = await connectMountToArmbar();
      expect(edges()).toBeGreaterThan(before);

      await userEvent.click(
        within(panel).getByRole("button", { name: "Delete connection" }),
      );
      expect(edges()).toBe(before);
      expect(screen.getByRole("status")).toHaveTextContent(
        "Connection deleted. Restore with Undo.",
      );

      await userEvent.click(screen.getByRole("button", { name: "Undo" }));
      expect(edges()).toBeGreaterThan(before);
    });

    it("ignores canvas shortcuts while a dialog is open, and Escape only closes the dialog", async () => {
      await renderApp();
      const panel = await connectMountToArmbar();
      const steps = () =>
        screen.getByTestId("canvas").querySelectorAll("[data-node]").length;
      const connections = edges();
      const stepCount = steps();

      await userEvent.click(screen.getByRole("button", { name: "Clear map" }));
      fireEvent.keyDown(window, { key: "Delete" });
      fireEvent.keyDown(window, { key: "Backspace" });
      fireEvent.keyDown(window, { key: "n" });
      fireEvent.keyDown(window, { key: "z", ctrlKey: true });
      expect(edges()).toBe(connections);
      expect(steps()).toBe(stepCount);

      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(
        within(panel).getByRole("button", { name: "Delete connection" }),
      ).toBeInTheDocument();
    });

    it("does nothing on Delete after undo has removed the selected connection", async () => {
      await renderApp();
      const before = edges();
      await connectMountToArmbar();
      const connected = edges();

      fireEvent.keyDown(window, { key: "z", ctrlKey: true });
      fireEvent.keyDown(window, { key: "Delete" });
      expect(
        screen.queryByText("Connection deleted. Restore with Undo."),
      ).not.toBeInTheDocument();
      expect(edges()).toBe(before);

      fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
      expect(edges()).toBe(connected);
    });

    it("does not open the delete prompt later for a step that undo has removed", async () => {
      await renderApp();
      await userEvent.click(screen.getByRole("button", { name: "Add step" }));
      (document.activeElement as HTMLElement).blur();

      fireEvent.keyDown(window, { key: "z", ctrlKey: true });
      fireEvent.keyDown(window, { key: "Delete" });
      fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("still deletes instantly, with no prompt, on the Delete key", async () => {
      await renderApp();
      const before = edges();
      await connectMountToArmbar();

      fireEvent.keyDown(window, { key: "Delete" });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(edges()).toBe(before);
      expect(screen.getByRole("status")).toHaveTextContent(
        "Connection deleted. Restore with Undo.",
      );
    });
  });

  it("deletes a step after confirmation and undoes it", async () => {
    await renderApp();
    clickStep("Omoplata");
    await userEvent.click(screen.getByRole("button", { name: "Delete step" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Delete step and its links" }),
    );
    expect(
      screen.queryByRole("button", { name: "Omoplata" }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(
      screen.getByRole("button", { name: "Omoplata" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Redo" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(
      screen.queryByRole("button", { name: "Omoplata" }),
    ).not.toBeInTheDocument();
  });

  it("still opens the download modal, with JSON available, when the map is too big for one image", async () => {
    mockRenderMapToPng.mockRejectedValue(new ExportTooLargeError());
    await renderApp();
    await userEvent.click(
      screen.getByRole("button", { name: "Download as image" }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      /too far to export as one image.*split it into smaller maps.*download the JSON/,
    );
    expect(
      within(dialog).getByRole("button", { name: "Download PNG" }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole("button", { name: "Download JSON" }),
    ).toBeEnabled();
    expect(within(dialog).queryByRole("img")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("status", { name: "Preparing download" }),
    ).not.toBeInTheDocument();
  });

  describe("shortcuts popup", () => {
    const popup = () =>
      screen.queryByRole("dialog", { name: "Keyboard shortcuts" });

    it("opens from the ? button and returns focus on Escape", async () => {
      await renderApp();
      const button = screen.getByRole("button", { name: "Keyboard shortcuts" });
      await userEvent.click(button);
      expect(popup()).toBeInTheDocument();
      await userEvent.keyboard("{Escape}");
      expect(popup()).toBeNull();
      expect(button).toHaveFocus();
    });

    it("opens with the ? key and blocks other shortcuts behind it", async () => {
      await renderApp();
      await userEvent.keyboard("?");
      expect(popup()).toBeInTheDocument();
      await userEvent.keyboard("n");
      expect(screen.queryByRole("button", { name: "New step" })).toBeNull();
    });

    it("leaves ? alone while typing", async () => {
      await renderApp();
      await userEvent.type(screen.getByLabelText("Map name"), "?");
      expect(popup()).toBeNull();
    });
  });

  describe("keeping the selection above the details sheet", () => {
    const realMatchMedia = window.matchMedia;
    let height: jest.SpyInstance;

    beforeEach(() => {
      // jsdom has no layout: give the details sheet a height. The screen is 768 tall.
      height = jest
        .spyOn(HTMLElement.prototype, "offsetHeight", "get")
        .mockReturnValue(400);
    });
    afterEach(() => {
      height.mockRestore();
      window.matchMedia = realMatchMedia;
    });

    const open = async (phone: boolean, y: number) => {
      window.matchMedia = ((query: string) => ({
        matches: phone && query.includes("max-width"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })) as unknown as typeof window.matchMedia;
      const map = createMap("Half guard");
      map.nodes = [createStep(100, y, { title: "Knee shield" })];
      map.vp = { x: 0, y: 0, k: 1 };
      await renderApp(new MemoryAdapter([map]));
      clickStep("Knee shield");
      return () =>
        screen.getByTestId("canvas").querySelector<HTMLElement>(".mm-layer")!
          .style.transform;
    };

    it("slides a covered step up to 30px above the sheet", async () => {
      // Bottom of the card is 600 + 45; the sheet's top is at 768 - 400.
      const transform = await open(true, 600);
      await waitFor(() =>
        expect(transform()).toBe("translate(0px, -307px) scale(1)"),
      );
    });

    it.each([
      ["a step that is already clear", true, 100],
      ["larger screens", false, 600],
    ])("does not move for %s", async (_, phone, y) => {
      const transform = await open(phone, y);
      await act(() => new Promise((done) => setTimeout(done, 400)));
      expect(transform()).toBe("translate(0px, 0px) scale(1)");
    });
  });

  describe("view mode", () => {
    beforeEach(() => localStorage.clear());
    afterAll(() => localStorage.clear());

    const enter = async () =>
      userEvent.click(screen.getByRole("button", { name: "Enable view mode" }));
    const details = () =>
      screen.getByRole("complementary", { name: "Details" });
    const noButton = (name: string | RegExp) =>
      expect(screen.queryByRole("button", { name })).toBeNull();
    const viewApp = async () => {
      localStorage.setItem("matmap.viewOnly", "true");
      renderWithProviders(<App />, { adapter: new MemoryAdapter() });
      await screen.findByRole("button", { name: "Armbar" });
    };

    it("hides the editing controls until Edit is pressed", async () => {
      await renderApp();
      await enter();
      for (const name of [
        "Add step",
        "Undo",
        "Redo",
        "Clear map",
        "Enable view mode",
      ])
        noButton(name);
      expect(screen.queryByLabelText("Map name")).toBeNull();
      expect(
        screen.getByRole("heading", { name: "Closed guard chain (example)" }),
      ).toBeInTheDocument();

      const edit = screen.getByRole("button", { name: "Enable editing" });
      // The floating button is the way back; the top bar leaves its room to the name.
      expect(screen.getByRole("banner")).not.toContainElement(edit);
      expect(screen.getByRole("status")).toHaveTextContent("View mode enabled");
      await userEvent.click(edit);
      expect(screen.getByRole("status")).toHaveTextContent("Editing enabled");
      expect(screen.getByLabelText("Map name")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Add step" }),
      ).toBeInTheDocument();
    });

    it("is remembered on this device", async () => {
      await viewApp();
      expect(
        screen.getByRole("button", { name: "Enable editing" }),
      ).toBeInTheDocument();
    });

    it("shows a step's details with nothing to change", async () => {
      await viewApp();
      clickStep("Mount");
      const panel = within(details());
      expect(panel.getByRole("heading", { name: "Mount" })).toBeInTheDocument();
      expect(panel.getByText(/Land high, low knees/)).toBeInTheDocument();
      expect(panel.queryByRole("textbox")).toBeNull();
      for (const name of [/Delete/, "Duplicate", /Connect to/, /Add media/])
        expect(panel.queryByRole("button", { name })).toBeNull();
    });

    it("ignores the editing keys", async () => {
      await viewApp();
      const count = () =>
        screen.getByTestId("canvas").querySelectorAll("[data-node]").length;
      const before = count();
      clickStep("Mount");
      await userEvent.keyboard("n{Meta>}c{/Meta}{Meta>}v{/Meta}{Delete}");
      expect(count()).toBe(before);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("pans instead of moving a dragged step, and ignores double-clicks", async () => {
      await viewApp();
      const card = screen.getByRole("button", { name: "Mount" });
      const canvas = screen.getByTestId("canvas");
      const layer = canvas.querySelector<HTMLElement>(".mm-layer")!;
      const at = [card.style.left, card.style.top, layer.style.transform];

      fireEvent.pointerDown(card, { pointerId: 1, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(card, { pointerId: 1, clientX: 90, clientY: 70 });
      fireEvent.pointerUp(card, { pointerId: 1, clientX: 90, clientY: 70 });
      expect([card.style.left, card.style.top]).toEqual(at.slice(0, 2));
      expect(layer.style.transform).not.toBe(at[2]);

      const before = canvas.querySelectorAll("[data-node]").length;
      fireEvent.doubleClick(canvas, { clientX: 5, clientY: 5 });
      expect(canvas.querySelectorAll("[data-node]")).toHaveLength(before);
    });

    it("leaves only opening maps in the maps menu", async () => {
      await viewApp();
      await userEvent.click(screen.getByRole("button", { name: "Your maps" }));
      const drawer = within(
        screen.getByRole("complementary", { name: "Your maps" }),
      );
      for (const name of [
        "New map",
        "Import plan",
        /^Add example/,
        /^Rename/,
        /^Duplicate/,
        /^Delete/,
      ])
        expect(drawer.queryByRole("button", { name })).toBeNull();
    });
  });

  describe("copy and paste", () => {
    const titled = (name: string) => screen.queryAllByRole("button", { name });

    it("pastes copies of the selected step, each one offset", async () => {
      await renderApp();
      clickStep("Armbar");
      await userEvent.keyboard("{Meta>}c{/Meta}");
      expect(screen.getByRole("status")).toHaveTextContent("Step copied");
      await userEvent.keyboard("{Meta>}v{/Meta}");
      await userEvent.keyboard("{Meta>}v{/Meta}");

      const copies = titled("Armbar");
      expect(copies).toHaveLength(3);
      expect(new Set(copies.map((c) => c.style.left)).size).toBe(3);
    });

    it("refills the spot of a paste that was undone", async () => {
      await renderApp();
      clickStep("Armbar");
      await userEvent.keyboard("{Meta>}c{/Meta}{Meta>}v{/Meta}{Meta>}v{/Meta}");
      const spots = () => titled("Armbar").map((c) => c.style.left);
      const before = spots();
      await userEvent.keyboard("{Meta>}z{/Meta}{Meta>}v{/Meta}");
      expect(spots()).toEqual(before);
    });

    it("does nothing when no step has been copied", async () => {
      await renderApp();
      await userEvent.keyboard("{Control>}c{/Control}{Control>}v{/Control}");
      expect(titled("Armbar")).toHaveLength(1);
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("leaves copy and paste in a text box to the browser", async () => {
      await renderApp();
      clickStep("Armbar");
      await userEvent.click(screen.getByLabelText("Map name"));
      await userEvent.keyboard("{Meta>}c{/Meta}{Meta>}v{/Meta}");
      expect(titled("Armbar")).toHaveLength(1);
    });

    it("pastes a step into another map", async () => {
      await renderApp();
      clickStep("Armbar");
      await userEvent.keyboard("{Meta>}c{/Meta}{Escape}");
      await userEvent.click(screen.getByRole("button", { name: "Your maps" }));
      await userEvent.click(screen.getByRole("button", { name: /new map/i }));
      (document.activeElement as HTMLElement).blur();
      await userEvent.keyboard("{Meta>}v{/Meta}");
      expect(titled("Armbar")).toHaveLength(1);
      expect(screen.queryByRole("button", { name: "Mount" })).toBeNull();
    });
  });

  describe("back to closest map", () => {
    const button = () =>
      screen.queryByRole("button", { name: "Back to closest map" });

    const openAt = async (x: number) => {
      const map = createMap("Half guard");
      map.nodes = [createStep(200, 200, { title: "Knee shield" })];
      map.vp = { x, y: 0, k: 1 };
      await renderApp(new MemoryAdapter([map]));
    };

    it("is not offered while a step is on screen", async () => {
      await openAt(0);
      expect(button()).toBeNull();
    });

    it("brings the map back when nothing is on screen", async () => {
      await openAt(-9000);
      await userEvent.click(button()!);
      await waitFor(() => expect(button()).toBeNull());
    });
  });

  describe("following undo and redo", () => {
    // jsdom has no layout, so the screen is the window: 1024 x 768.
    const transform = () =>
      screen.getByTestId("canvas").querySelector<HTMLElement>(".mm-layer")!
        .style.transform;
    const details = () =>
      screen.queryByRole("complementary", { name: "Details" });

    it("centres on a restored step without opening the panel", async () => {
      const map = createMap("Half guard");
      map.nodes = [createStep(100, 100, { title: "Knee shield" })];
      map.vp = { x: 0, y: 0, k: 1 };
      await renderApp(new MemoryAdapter([map]));

      await userEvent.click(screen.getByRole("button", { name: "Add step" }));
      await userEvent.keyboard("{Escape}");
      await userEvent.click(screen.getByRole("button", { name: "Undo" }));
      await userEvent.click(screen.getByRole("button", { name: "Redo" }));

      const added = screen.getByRole("button", { name: "New step" });
      const x = 512 - parseFloat(added.style.left);
      const y = 384 - parseFloat(added.style.top);
      await waitFor(() =>
        expect(transform()).toBe(`translate(${x}px, ${y}px) scale(1)`),
      );
      expect(details()).toBeNull();
    });

    it("does not reopen the panel when redo brings back the selected step", async () => {
      await renderApp();
      await userEvent.click(screen.getByRole("button", { name: "Add step" }));
      expect(details()).not.toBeNull();
      await userEvent.click(screen.getByRole("button", { name: "Undo" }));
      await userEvent.click(screen.getByRole("button", { name: "Redo" }));
      expect(
        screen.getByRole("button", { name: "New step" }),
      ).toBeInTheDocument();
      expect(details()).toBeNull();
    });
  });

  describe("floating undo/redo", () => {
    const realMatchMedia = window.matchMedia;
    afterEach(() => {
      window.matchMedia = realMatchMedia;
    });
    const setPhone = (phone: boolean) => {
      window.matchMedia = ((query: string) => ({
        matches: phone && query.includes("max-width"),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      })) as typeof window.matchMedia;
    };

    it("is not rendered on larger screens", async () => {
      setPhone(false);
      await renderApp();
      expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(1);
    });

    it("keeps the shortcuts button on a phone", async () => {
      setPhone(true);
      await renderApp();
      expect(
        screen.getByRole("button", { name: "Keyboard shortcuts" }),
      ).toBeInTheDocument();
    });

    it("moves Clear map and the theme toggle into the maps menu on a phone", async () => {
      setPhone(true);
      await renderApp();
      const bar = within(screen.getByRole("banner"));
      expect(bar.queryByRole("button", { name: "Clear map" })).toBeNull();
      expect(bar.queryByRole("button", { name: /^Theme:/ })).toBeNull();

      await userEvent.click(bar.getByRole("button", { name: "Your maps" }));
      const drawer = screen.getByRole("complementary", { name: "Your maps" });
      expect(
        within(drawer).getByRole("button", { name: /^Theme:/ }),
      ).toBeInTheDocument();
      await userEvent.click(
        within(drawer).getByRole("button", { name: "Clear map" }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Clear everything" }),
      );
      expect(screen.queryByRole("button", { name: "Armbar" })).toBeNull();
      expect(drawer).toHaveAttribute("aria-hidden", "true");
    });

    it("downloads from the maps menu on a phone", async () => {
      setPhone(true);
      URL.createObjectURL = jest.fn(() => "blob:preview");
      URL.revokeObjectURL = jest.fn();
      mockRenderMapToPng.mockResolvedValue(new Blob(["png"]));
      await renderApp();
      const bar = within(screen.getByRole("banner"));
      expect(
        bar.queryByRole("button", { name: "Download as image" }),
      ).toBeNull();

      await userEvent.click(bar.getByRole("button", { name: "Your maps" }));
      const drawer = screen.getByRole("complementary", { name: "Your maps" });
      await userEvent.click(
        within(drawer).getByRole("button", { name: "Download as image" }),
      );
      expect(await screen.findByRole("dialog")).toBeInTheDocument();
    });

    it("undoes and redoes from the floating buttons on a phone", async () => {
      setPhone(true);
      await renderApp();
      // The top bar's own (CSS-hidden) buttons come first; the floating pair is last.
      const last = (name: string) =>
        screen.getAllByRole("button", { name }).at(-1)!;
      expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(2);
      expect(last("Undo")).toBeDisabled();

      clickStep("Omoplata");
      await userEvent.click(
        screen.getByRole("button", { name: "Delete step" }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Delete step and its links" }),
      );
      expect(
        screen.queryByRole("button", { name: "Omoplata" }),
      ).not.toBeInTheDocument();

      await userEvent.click(last("Undo"));
      expect(
        screen.getByRole("button", { name: "Omoplata" }),
      ).toBeInTheDocument();
      await userEvent.click(last("Redo"));
      expect(
        screen.queryByRole("button", { name: "Omoplata" }),
      ).not.toBeInTheDocument();
    });
  });

  it("opens a Yes/No modal for a selected step on the Delete key, and No cancels", async () => {
    await renderApp();
    clickStep("Omoplata");
    fireEvent.keyDown(window, { key: "Delete" });
    const dialog = screen.getByRole("dialog", { name: "Delete step" });
    expect(
      within(dialog).getByText("Delete this step and its links?"),
    ).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole("button", { name: "No" }));
    expect(
      screen.queryByRole("dialog", { name: "Delete step" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Omoplata" }),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Delete" });
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(
      screen.queryByRole("button", { name: "Omoplata" }),
    ).not.toBeInTheDocument();
  });

  it("starts on the safe choice in a confirmation, and hands focus back when it closes", async () => {
    await renderApp();
    const clear = screen.getByRole("button", { name: "Clear map" });
    await userEvent.click(clear);
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(clear).toHaveFocus();
  });

  it("clears the map after confirmation and undoes it", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Clear map" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Clear everything" }),
    );
    expect(
      screen.queryByRole("button", { name: "Armbar" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear map" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("button", { name: "Armbar" })).toBeInTheDocument();
  });

  it("adds a media link to a step", async () => {
    await renderApp();
    clickStep("Armbar");
    await userEvent.type(
      screen.getByLabelText("Media link"),
      "https://youtube.com/watch?v=x{Enter}",
    );
    expect(
      screen.getByRole("link", { name: /youtube\.com/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Armbar" })).toHaveTextContent(
      "1 media",
    );
  });

  it("creates a new empty map from the drawer", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Your maps" }));
    await userEvent.click(screen.getByRole("button", { name: "New map" }));
    expect(screen.getByLabelText("Map name")).toHaveValue("Untitled map");
    expect(screen.getByText("Start your chain")).toBeInTheDocument();
  });

  it("blocks text selection only while a pointer is down on the canvas", async () => {
    await renderApp();
    const canvas = screen.getByTestId("canvas");
    expect(canvas).not.toHaveAttribute("data-gesture");
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 5, clientY: 5 });
    expect(canvas).toHaveAttribute("data-gesture", "true");
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 5, clientY: 5 });
    expect(canvas).not.toHaveAttribute("data-gesture");
    fireEvent.pointerDown(canvas, { pointerId: 2, clientX: 5, clientY: 5 });
    fireEvent.pointerCancel(canvas, { pointerId: 2 });
    expect(canvas).not.toHaveAttribute("data-gesture");
  });

  it("clears any text selection when the canvas is pressed, including Select All", async () => {
    await renderApp();
    const canvas = screen.getByTestId("canvas");
    const press = () => {
      fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 5, clientY: 5 });
      fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 5, clientY: 5 });
    };
    const selection = window.getSelection()!;

    selection.selectAllChildren(canvas);
    expect(selection.rangeCount).toBe(1);
    press();
    expect(selection.rangeCount).toBe(0);

    // Select All starts at the page body, outside the canvas.
    selection.selectAllChildren(document.body);
    expect(selection.rangeCount).toBe(1);
    press();
    expect(selection.rangeCount).toBe(0);

    selection.selectAllChildren(
      screen.getByLabelText("Map name").parentElement!,
    );
    press();
    expect(selection.rangeCount).toBe(0);
  });

  describe("download", () => {
    beforeEach(() => {
      URL.createObjectURL = jest.fn(() => "blob:preview");
      URL.revokeObjectURL = jest.fn();
    });

    it("shows a loading overlay while the image renders, then the download modal", async () => {
      let finish!: (blob: Blob | null) => void;
      mockRenderMapToPng.mockReturnValue(
        new Promise((resolve) => (finish = resolve)),
      );
      await renderApp();
      await userEvent.click(
        screen.getByRole("button", { name: "Download as image" }),
      );

      expect(
        await screen.findByRole("status", { name: "Preparing download" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await act(async () => finish(new Blob(["png"], { type: "image/png" })));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();
      expect(
        screen.queryByRole("status", { name: "Preparing download" }),
      ).not.toBeInTheDocument();
    });

    it("locks the app and its shortcuts while the image renders", async () => {
      let finish!: (blob: Blob | null) => void;
      mockRenderMapToPng.mockReturnValue(
        new Promise((resolve) => (finish = resolve)),
      );
      await renderApp();
      const canvas = screen.getByTestId("canvas");
      const count = () => [
        canvas.querySelectorAll("[data-node]").length,
        canvas.querySelectorAll("[data-edge]").length,
      ];
      clickStep("Mount");
      const before = count();
      await userEvent.click(
        screen.getByRole("button", { name: "Download as image" }),
      );
      const overlay = await screen.findByRole("status", {
        name: "Preparing download",
      });

      fireEvent.keyDown(window, { key: "n" });
      fireEvent.keyDown(window, { key: "Delete" });
      expect(count()).toEqual(before);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      // jsdom doesn't act on `inert`, so check the attribute covers the app but not the overlay.
      expect(canvas.closest("[inert]")).not.toBeNull();
      expect(overlay.closest("[inert]")).toBeNull();

      await act(async () => finish(new Blob(["png"], { type: "image/png" })));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();
      expect(canvas.closest("[inert]")).toBeNull();
    });

    it("removes the overlay and opens the modal with JSON only when the browser cannot draw the image", async () => {
      mockRenderMapToPng.mockResolvedValue(null);
      await renderApp();
      await userEvent.click(
        screen.getByRole("button", { name: "Download as image" }),
      );

      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "This browser couldn't draw the image.",
      );
      expect(
        within(dialog).getByRole("button", { name: "Download PNG" }),
      ).toBeDisabled();
      expect(
        within(dialog).getByRole("button", { name: "Download JSON" }),
      ).toBeEnabled();
      expect(
        screen.queryByRole("status", { name: "Preparing download" }),
      ).not.toBeInTheDocument();
    });
  });

  it("adds a step on a double-click of the empty mat, but not on a step or connection", async () => {
    await renderApp();
    const canvas = screen.getByTestId("canvas");
    const steps = () => canvas.querySelectorAll("[data-node]").length;
    const before = steps();
    const press = (el: Element) => {
      fireEvent.pointerDown(el, { pointerId: 1, clientX: 40, clientY: 40 });
      fireEvent.pointerUp(el, { pointerId: 1, clientX: 40, clientY: 40 });
    };

    // Browsers deliver the dblclick to the capturing canvas, not to the step that was pressed.
    const card = screen.getByRole("button", { name: "Armbar" });
    press(card);
    fireEvent.doubleClick(canvas, { clientX: 40, clientY: 40 });
    fireEvent.doubleClick(card);
    expect(steps()).toBe(before);

    const edge = canvas.querySelector("[data-edge]")!;
    press(edge);
    fireEvent.doubleClick(canvas, { clientX: 40, clientY: 40 });
    expect(steps()).toBe(before);

    press(canvas);
    fireEvent.doubleClick(canvas, { clientX: 40, clientY: 40 });
    expect(steps()).toBe(before + 1);
  });

  it("cancels native drags starting inside the canvas", async () => {
    await renderApp();
    expect(fireEvent.dragStart(screen.getByTestId("canvas"))).toBe(false);
  });

  it("imports a plan file as a new map", async () => {
    await renderApp();
    const src = createMap("Half guard");
    src.nodes = [createStep(0, 0, { title: "Knee shield" })];
    const file = new File([JSON.stringify(src)], "half-guard.json", {
      type: "application/json",
    });
    await userEvent.click(screen.getByRole("button", { name: "Your maps" }));
    await userEvent.upload(screen.getByLabelText("Plan file"), file);
    await waitFor(() =>
      expect(screen.getByLabelText("Map name")).toHaveValue("Half guard"),
    );
    expect(
      screen.getByRole("button", { name: "Knee shield" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      'Imported "Half guard"',
    );
  });

  it("saves an imported plan once, straight away, before opening it", async () => {
    class CountingAdapter extends MemoryAdapter {
      saves: string[] = [];
      async save(map: Parameters<MemoryAdapter["save"]>[0]) {
        this.saves.push(map.name);
        return super.save(map);
      }
    }
    const adapter = new CountingAdapter();
    await renderApp(adapter);
    const src = createMap("Half guard");
    src.nodes = [createStep(0, 0, { title: "Knee shield" })];
    await userEvent.click(screen.getByRole("button", { name: "Your maps" }));
    await userEvent.upload(
      screen.getByLabelText("Plan file"),
      new File([JSON.stringify(src)], "hg.json", { type: "application/json" }),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Map name")).toHaveValue("Half guard"),
    );
    expect(
      [...adapter.saved.values()].some((m) => m.name === "Half guard"),
    ).toBe(true);

    await act(async () => {
      await new Promise((resolve) =>
        setTimeout(resolve, SAVE_DEBOUNCE_MS + 150),
      );
    });
    expect(adapter.saves.filter((n) => n === "Half guard")).toHaveLength(1);
  });

  it("refuses an import that does not fit in storage, with advice, and adds nothing", async () => {
    class FullAdapter extends MemoryAdapter {
      async save(): Promise<void> {
        throw new StorageFullError("full");
      }
    }
    const adapter = new FullAdapter();
    await renderApp(adapter);
    const src = createMap("Half guard");
    src.nodes = [createStep(0, 0, { title: "Knee shield" })];
    await userEvent.click(screen.getByRole("button", { name: "Your maps" }));
    await userEvent.upload(
      screen.getByLabelText("Plan file"),
      new File([JSON.stringify(src)], "hg.json", { type: "application/json" }),
    );

    expect(
      await screen.findByText(
        /isn't enough room in this browser's storage.*Delete old maps or large images.*use links/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Imported "Half guard"/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Map name")).toHaveValue(
      "Closed guard chain (example)",
    );
    expect(
      screen.queryByRole("button", { name: /Half guard/ }),
    ).not.toBeInTheDocument();
  });

  it("shows advice when an import fails, and leaves the open map alone", async () => {
    await renderApp();
    const user = userEvent.setup({ applyAccept: false });
    const bad = JSON.parse(JSON.stringify(createMap("Bad")));
    bad.nodes = [
      {
        id: "n1",
        x: 0,
        y: 0,
        title: "Pic",
        category: "guard",
        notes: "",
        media: [
          {
            id: "m",
            kind: "url",
            type: "link",
            name: "x",
            url: "javascript:alert(1)",
          },
        ],
      },
    ];
    await user.click(screen.getByRole("button", { name: "Your maps" }));
    await user.upload(
      screen.getByLabelText("Plan file"),
      new File([JSON.stringify(bad)], "bad.json", { type: "application/json" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      /Step "Pic" has a link.*replace it with a regular link/,
    );
    expect(screen.getByLabelText("Map name")).toHaveValue(
      "Closed guard chain (example)",
    );

    await user.upload(
      screen.getByLabelText("Plan file"),
      new File(["hi"], "notes.txt", { type: "text/plain" }),
    );
    expect(
      await screen.findByText(/Only JSON files can be imported/),
    ).toBeInTheDocument();
  });

  it("switches theme from the top bar", async () => {
    await renderApp();
    // jsdom's matchMedia stub reports no dark preference, so leaving "system" flips to the opposite side.
    await userEvent.click(
      screen.getByRole("button", { name: /Theme: system/ }),
    );
    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute("data-theme", "dark"),
    );
  });
});
