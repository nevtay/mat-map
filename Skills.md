---
name: mat-map-development
description: Recipes for extending the Mat Map BJJ mind-map app (React + TypeScript + Vite + Tailwind). Use when adding step types, map edits, panel sections, storage backends, shortcuts, export or import features, new data fields or tests to this codebase.
---

# Mat Map: development skills

Each recipe lists the files to touch, in order, and the check that proves it works. Read `CLAUDE.md` first for architecture and conventions.

Always finish with:

```bash
npm run format && npm run typecheck && npm test
```

---

## 1. Add a step type (category)

Example: a "Leg lock" type.

1. `src/types/index.ts`: add `"leglock"` to `CategoryId`.
2. `src/index.css`: add `--c-leglock: #……;` to `:root`. Pick a mid-tone that reads on both `#e6e3eb` and `#1e1b23`, or redefine it in both dark blocks.
3. `src/config/categories.ts`: add `{ id: "leglock", name: "Leg lock", color: "var(--c-leglock)" }` where it should appear in the picker.
4. Nothing else is needed. The picker, cards and PNG export read from `CATEGORIES`.

**Check:** `CategoryPicker.test.tsx` counts `CATEGORIES.length` radios, so it still passes. Run the app and pick the new type.

---

## 2. Add a new edit to a map (MapAction)

Example: "lock a step so it can't be dragged".

1. `src/types/index.ts`: add the field to `Step` (`locked?: boolean`). Optional fields avoid a migration. For a required field, bump `SCHEMA_VERSION` and default it in `migrate()`.
2. `src/state/mapReducer.ts`: add the action to the `MapAction` union and a `case` returning a **new** map. Use the `mapStep` / `mapConnection` helpers.
3. Call it from a component: `apply({ type: "toggleLock", id }, "push")`. Choose the history mode deliberately:
   - discrete click → `"push"`
   - typing → `{ key: "field:" + id }` plus `onBlur={endGroup}`
   - continuous or visual-only change → `"skip"`
4. `src/state/mapReducer.test.ts`: add a test that asserts the result and that the input was not mutated.

---

## 3. Connections: multiple destinations and draggable waypoints

A `Connection` can fan out to several destinations (`to: string[]`), one shared label/trigger for
all of them, and each destination can have its own custom bend point
(`waypoints?: Record<string, Point>`) so its curve can be dragged clear of other cards.

1. Reducer actions (`src/state/mapReducer.ts`): `addConnectionTarget` / `removeConnectionTarget`
   edit `to`; `setConnectionWaypoint({ id, to, point })` sets a destination's bend point, or clears
   it when `point` is `null`. Removing a destination, deleting its step, or reversing the
   connection all prune the matching `waypoints` entry through the `dropWaypoint` helper — keep
   that in sync if you add another way to change `to`.
2. Geometry (`src/lib/geometry.ts`): `edgeGeometry(a, aSize, b, bSize, waypoint?)` takes an
   optional waypoint and bends the cubic so it passes exactly through that point at `t = 0.5`
   (reported back as `mid`), via a quadratic-to-cubic degree elevation. With no waypoint it falls
   back to the default dominant-axis bend.
3. Rendering (`src/components/canvas/ConnectionLayer.tsx`): each destination gets either the
   trigger-label chip (`.mm-elabel`, when `e.label` is set) or a plain dot (`.mm-ewaypoint`,
   when it isn't) positioned at `g.mid`. Both carry `data-elabel={e.id}` and `data-eto={toId}` —
   that's the only thing the drag gesture cares about.
4. Dragging (`src/components/canvas/MindMapCanvas.tsx`): `onPointerDown` looks for
   `[data-elabel]` and starts an `'elabel'` gesture, reading the start position straight off the
   element's own `style.left`/`style.top` (always the current `mid`, default or custom). Moves
   dispatch `setConnectionWaypoint` with history `'skip'`, after one `checkpoint()` on the first
   move — the same pattern as dragging a step.
5. Anything that draws connections must read `e.waypoints?.[toId]` and pass it through
   `edgeGeometry` — both `ConnectionLayer.tsx` and `src/lib/exportPng.ts` do. If you add a new
   per-edge visual, also fold its extent into the PNG export's bounds calculation (recipe 7)
   or it can bleed outside the exported image.

**Check:** `mapReducer.test.ts` covers add/remove/waypoint/prune; `geometry.test.ts` checks the
waypoint bend. In the app, drag a connection's label (or dot, for an unlabeled one) and confirm
Undo restores the original curve in one step.

---

## 4. Add a section to the step panel

1. Create `src/components/panel/MySection.tsx`. Wrap content in `<Section title="…" action={…}>` from `components/ui/Section`.
2. Use only token classes (`shadow-nm-in-sm` for wells, `NeuButton` variants for actions, `.label` for small caps).
3. Render it in `StepEditor.tsx` in reading order (Type → Notes → Media → Connections → actions).
4. Keep the section presentational: take data and callbacks as props, and let `StepEditor` call `apply`. That makes it testable with plain `render`, as in `MediaSection.test.tsx`.

---

## 5. Swap localStorage for a real backend

1. Create `src/storage/myBackendAdapter.ts` implementing `StorageAdapter`:
   - `list()` returns `MindMap[]`. Pass each record through `migrate()`.
   - `save(map)` is an upsert by `map.id`. It's called debounced, once per changed map. Import plan calls it once up front and only opens the map if it succeeds. Throw `StorageFullError` (from `StorageAdapter.ts`) when there's no room, so the import toast can tell people what to delete.
   - `remove(id)`
   - `upload(file)` stores the file and returns `{ id, kind: 'upload', type, name, url }`. Throw `new Error(readableMessage)` on failure; the UI shows the message as a toast.
   - `description` is shown at the bottom of the maps drawer ("Saved to your account").
2. `src/main.tsx`: `<AppProviders adapter={new MyBackendAdapter(...)}>`.
3. Test with an in-memory fake (see `MemoryAdapter` in `src/test/renderWithProviders.tsx`). Never hit the network in Jest.

Media render from `mediaSrc(m)`, which prefers `dataUrl` and then `url`, so hosted uploads work without UI changes.

Importing plans (recipe 10) only accepts uploaded media as inline JPEG data URLs. If your backend returns hosted uploads (`url` instead of `dataUrl`), extend `parseMedia` in `src/lib/importPlan.ts` to accept them, with a test.

---

## 6. Add a keyboard shortcut

1. `src/hooks/useKeyboardShortcuts.ts`: add a handler to `ShortcutHandlers` and a branch in `onKey`. Shortcuts are ignored while typing, while a dialog is open and while a download is being prepared.
2. `src/App.tsx`: pass the handler.
3. Add it to `src/config/shortcuts.ts`, so the `?` popup lists it.
4. Mention it in a `title` tooltip on the matching button (as with `Undo (Ctrl+Z)`).

---

## 7. Change what the PNG export draws

`src/lib/exportPng.ts` draws everything by hand on a canvas. It doesn't screenshot the DOM, which keeps output crisp and avoids cross-origin issues.

- Colours: read with `cssVar('--token')` or `resolveColor(category.color)` so both themes export correctly.
- Card geometry comes from `sizeOf(id)` (measured DOM size), so layout matches the screen.
- The canvas scale comes from `exportScale(W, H)`, which keeps the image under the browser's canvas limits. Size anything new in logical pixels and let `exportScale` decide the scale; don't hard-code a multiplier.
- Pure helpers (like `wrapText` and `exportScale`) should be exported and unit-tested. Canvas calls themselves aren't tested in jsdom.
- **The canvas size comes from `mapBounds(map.nodes, sizeOf)`, then grown to also contain every
  curve's Bezier control points (a cubic Bezier always lies within the convex hull of
  `p1, c1, c2, p2`) and every label chip's measured width.** If you add a new per-edge visual
  (another decoration, a bigger label, a second line), extend that same bounds-growing loop —
  otherwise a dragged waypoint or a long label near an edge can bleed into the title or get
  clipped at the canvas edge instead of growing the image.

---

## 8. Write tests

- **Pure logic** (`lib/`, reducers): plain Jest, no rendering.
- **Presentational components:** `render(<X … />)` + `userEvent`, query by role and label.
- **Anything using the stores:** `renderWithProviders(<App />, { adapter: new MemoryAdapter([...]) })`, then `await screen.findByLabelText('Map name')` to wait for the load.
- **Canvas clicks:** use `fireEvent.pointerDown` + `fireEvent.pointerUp` on the step card (`getByRole('button', { name: stepTitle })`).
- **Phone layout:** jsdom has no CSS, so Tailwind breakpoints do nothing. UI that differs by screen size is switched in JS with `useMediaQuery`; override `window.matchMedia` in the test to pick a size.
- **Saving:** use fake timers and advance by `SAVE_DEBOUNCE_MS`, then inspect `adapter.saved`.

---

## 9. Design rules (neumorphic, purple/black)

- Surfaces share the page colour (`bg-base`). Depth comes only from paired light/dark shadows (`shadow-nm*`). Pressed and input states use inset shadows (`shadow-nm-in*`).
- Accent is a rich purple (`text-accent`). The single strong fill is `.btn-primary` (purple → near-black). Use it for at most one primary action per area.
- Headings are uppercase `.display`, labels are mono `.label`, and body text is Figtree. Keep these roles distinct.
- Every colour must be a token defined for light, dark-by-OS and `data-theme="dark"`.

---

## 10. Add a field to steps, connections or media (keep import/export working)

Plans leave the app as JSON (`lib/exportJson.ts`) and come back through `lib/importPlan.ts`, which treats the file as untrusted and copies only the fields it knows. A new field is **silently dropped on import** until the importer learns about it.

1. `src/types/index.ts`: add the field. Bump `SCHEMA_VERSION` if old data needs it, and teach `migrate()` (`lib/mapFactory.ts`) to fill it in.
2. `src/lib/importPlan.ts`: validate the field (type, length or range, allowed values) in `parseSteps`, `parseConnections` or `parseMedia`, and copy it into the rebuilt object. Reject bad values with `new ImportError(...)`. Write the message for the user and end it with what to try (see `HINT_EXPORT`, `HINT_MEDIA`).
3. `src/lib/importPlan.test.ts`: cover a good value and a hostile one, and check a rebuilt map keeps the field.
4. Anything that becomes a link or an `src` must pass `safeHref` (http/https only). Never render imported text as HTML.
5. Failure toasts with advice use `toast(message, { duration: LONG_TOAST_MS })` so people have time to read them.
