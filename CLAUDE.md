# Mat Map

A mind-map app for Brazilian jiu-jitsu. Users chain positions, sweeps, passes and submissions as **steps**, link them with **connections** (labelled with the partner's reaction that triggers the branch), and attach notes and media to each step. Maps are renamable, exportable as PNG or JSON, importable from JSON, and themed light/dark in a neumorphic style.

## Stack

- React 18 + TypeScript (strict), built with Vite 5
- Tailwind CSS 3 (PostCSS build, not the CDN). Colours and shadows are CSS variables (see `src/index.css`) mapped into Tailwind in `tailwind.config.ts`
- Jest 29 + ts-jest + React Testing Library + user-event, jsdom environment
- No runtime dependencies besides React. No router and no state library: plain reducers + context

## Commands

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # tsc -b, then vite build into dist/
npm run preview        # serve dist/
npm test               # jest
npm run test:watch
npm run test:coverage
npm run typecheck
npm run format        # Prettier, default settings
npm run format:check
```

Run `npm run format:check && npm run typecheck && npm test` before calling a change done.

## Layout

```
src/
  main.tsx               entry: providers + <App/>
  App.tsx                composes canvas, top bar, drawer, panel; owns export + shortcuts
  AppProviders.tsx       Toast → MapStore (with storage adapter) → Editor providers
  index.css              Tailwind layers + ALL design tokens (light, dark, data-theme)
  types/index.ts         MindMap, Step, Connection, MediaItem, Viewport, Selection
  config/
    categories.ts        step types (Position, Guard, Sweep, Submission…) + colours
    shortcuts.ts         the list shown in the shortcuts popup
    constants.ts         zoom limits, debounce, storage keys, schema version
  lib/                   pure helpers, no React
    changedPoint.ts      where two versions of a map differ, so the view can follow undo/redo
    geometry.ts          card border points, bezier connections, bounds
    viewport.ts          zoom-around-point, screen↔world, fit-to-screen
    mapFactory.ts        createMap/createStep/createConnection/cloneMap/migrate/example map
    media.ts             URL parsing + classification, mime → media type, safeHref (http/https only)
    imageCompress.ts     resize + JPEG re-encode (binary search on quality) to fit the upload cap
    exportPng.ts         draws the map to a <canvas> → PNG Blob (no DOM screenshot)
    exportJson.ts        map → JSON Blob (the file Import plan reads back)
    importPlan.ts        validates an untrusted plan file and rebuilds it as a new map; ImportError messages carry advice
    filename.ts, download.ts, cssVar.ts, ids.ts, math.ts
  state/
    mapReducer.ts        pure edits to ONE map (MapAction union)
    libraryReducer.ts    all maps + current id + undo/redo history
    MapStoreContext.tsx  useMapStore(): reducer + load/save through the StorageAdapter
    EditorContext.tsx    useEditor(): selection, tap-to-connect, drawer, delete-confirm (not saved)
    ToastContext.tsx     useToast(): toast(message, { duration? })
  storage/
    StorageAdapter.ts    interface every backend implements
    localStorageAdapter.ts  default: one localStorage key, uploads inlined as data URLs
  hooks/                 useTheme, useViewport, useNodeSizes, useMapActions, useKeyboardShortcuts, useRevealSelection, useCenterOnRestore, useStepClipboard, useInert, useMediaQuery
  components/
    ui/                  NeuButton, Icon, Section, Wordmark (primitives)
    layout/              TopBar, ZoomControls, FloatingHistory, ShortcutsButton, ViewModeButton, RoundButton, ShortcutsModal, Modal, ExportPreview, ExportingOverlay, DeleteStepModal, ClearMapModal
    canvas/              MindMapCanvas (all pointer gestures), StepCard, ConnectionLayer, EmptyState, LinkHint, BackToSteps
    drawer/              MapDrawer (incl. Import plan), MapListItem
    panel/               DetailsPanel → StepEditor | ConnectionEditor, CategoryPicker, MediaSection, MediaCard, ConnectionsList
  test/                  setupTests.ts, renderWithProviders.tsx (MemoryAdapter), styleStub.ts
```

Tests sit next to the code they cover (`*.test.ts(x)`). Import with the `@/` alias (maps to `src/`).

## How data flows

1. Components call `apply(action, history?)` from `useMapStore()`.
2. `libraryReducer` runs `mapReducer` on the open map, stamps `updatedAt` and records undo history.
3. `MapStoreProvider` notices changed map objects (by reference) and saves each through the adapter after `SAVE_DEBOUNCE_MS`. Maps that disappear are removed.

History modes passed to `apply`:

- `'push'` (default): one undo step.
- `{ key }`: consecutive edits with the same key merge (typing). Call `endGroup()` on blur. A group that ends up back where it started (e.g. the text box's own Ctrl/Cmd+Z) drops its undo step.
- `'skip'`: no undo step (viewport, mid-drag moves). A drag calls `checkpoint()` once on the first move.

Never mutate a map. Reducers return new objects; persistence relies on reference changes.

## Conventions

- **Formatting:** Prettier with its default settings (`.prettierrc` is `{}`), pinned in `package.json`. Run `npm run format` rather than formatting by hand.
- **Styling:** Tailwind utilities using the token colours (`bg-base`, `text-ink2`, `text-accent`, `shadow-nm`, `shadow-nm-in-sm`). Never hard-code a hex colour in a component. Add a token to all three blocks in `index.css` (`:root`, the dark media query, `[data-theme='dark']`) and, if needed, to `tailwind.config.ts`.
- **Top bar:** purple with light text in both themes (the `--bar*` tokens; lighter in light mode). The zoom and floating undo/redo controls (`mm-bar mm-float`) match it in light mode only. `.mm-bar` in `index.css` overrides the tokens for everything inside it, so add any new token its contents use there too.
- **Neumorphism:** raised = `shadow-nm*`, pressed/inputs = `shadow-nm-in*`, buttons get `nm-press`. Primary actions use `.btn-primary` (purple → black gradient).
- **Typography:** headings use `.display` (Big Shoulders Display, uppercase). Labels use `.label` (IBM Plex Mono, uppercase, tracked). Body text is Figtree.
- **Canvas:** step cards are absolutely positioned at their centre (`x`, `y` in world coordinates) inside a transformed layer. Pointer logic is delegated through `data-node`, `data-handle`, `data-edge`, `data-elabel` (a connection's trigger label/waypoint dot, draggable to bend its curve) and `data-overlay` attributes in `MindMapCanvas`. Keep those attributes when restyling.
- **Card sizes:** `StepCard` reports its size to `useNodeSizes`. Connections, fit-to-screen and PNG export read it. jsdom reports 0, so the default size from `constants.ts` is used in tests.
- **Copy:** plain, direct, BJJ vocabulary ("step", "connection", "trigger"). Deleting a step and clearing the map confirm in-page; deleting a connection is instant, with a toast pointing to Undo. There are no `window.confirm` dialogs.
- **Accessibility:** every input has a label, icon buttons have `aria-label`, hidden drawers are `inert` (via `useInert`), and focus rings come from `:focus-visible`. Every dialog goes through `Modal`, which renders into `document.body` (so it covers the whole screen from anywhere), moves focus in, keeps Tab inside and returns focus to the opener on close. Put `data-autofocus` on the safe button (No, Cancel) in confirmations.
- **Tests:** query by role and label (RTL), not by class. Use `renderWithProviders` + `MemoryAdapter` for anything touching the store. Canvas clicks need `fireEvent.pointerDown`/`pointerUp` (see `App.test.tsx`).

## Gotchas

- Schema changes: bump `SCHEMA_VERSION` and teach `migrate()` in `lib/mapFactory.ts` to upgrade old data. Add a test.
- `lib/importPlan.ts` copies only the fields it knows. A new field on `Step`, `Connection` or `MediaItem` is silently dropped on import until you add it there (with validation) and to its tests.
- Imported files are untrusted: only http(s) links and uploaded-JPEG data URLs pass, and `MediaCard` only sets `href` for http(s). Don't render imported strings as HTML or as a URL without checking the protocol.
- `importMap` is async: it saves through the adapter first and adds the map only if that succeeds. Adapters should throw `StorageFullError` from `save()` when out of room, which `MapDrawer` turns into advice (delete maps or images, use links).
- Pass a toast `tone`: `success` (green border) when something worked, `error` (red) when it didn't happen; leave it off for progress messages.
- Failure toasts that carry advice use `toast(msg, { duration: LONG_TOAST_MS })`. Import errors already say what to try next (delete media, use links).
- `MindMapCanvas` sets `data-gesture` on the stage while a pointer is down, and CSS (`.mm-stage[data-gesture]`) turns text selection off only then. Don't add permanent `user-select: none` to new canvas elements, and keep text in the details panel selectable.
- The stage captures the pointer, so the browser delivers `click`/`dblclick` to the stage, not the step you pressed. `e.target` can't tell you what was hit. Use what `onPointerDown` recorded (`pressedOnItem`), and add any new interactive canvas element to `ITEM_SELECTOR`, or double-clicking it will add a step.
- Download first draws the PNG (the slow part: PNG encoding), so `App.exportImage` shows `ExportingOverlay` and waits a frame so it can paint. The overlay fades in after 100ms (`.mm-delayed-fade`) so quick exports don't flash. While `exporting`, everything under the overlay is `inert` and shortcuts are off, so the map can't change between the PNG and a JSON download. Put new app UI inside that wrapper. Keep all of this if you change the export flow.
- Below 768px the details panel is a bottom sheet. `useRevealSelection` slides the mat (`viewport.glideTo`) so a newly selected step or connection sits 30px above it. It finds the sheet by `data-details` and reads `offsetHeight`, which ignores the slide-in transform.
- Undo/redo set `restored` (the map before and after). `useCenterOnRestore` glides to what differs, found by comparing object references, and drops a selection that the change removes or brings back so the panel doesn't open.
- Copy/paste uses the app's own clipboard (`useStepClipboard`), not the system's. A step is copied without its connections, the same as the panel's Duplicate button (both use `copyStep`).
- View mode (`viewOnly` in `useMapStore`, remembered in localStorage) blocks every map change in the store itself, except saving the viewport. Hiding controls is on top of that, so a new way to edit must go through the store, and its control should be hidden when `viewOnly`. The panel shows `StepView` / `ConnectionView` instead of the editors: a new field shown in an editor needs adding there too.
- `exportPng.ts` reads colours from CSS variables at export time, so the PNG matches the active theme. New visual elements on cards must also be drawn there.
- PNG export draws at 2x, lowered by `exportScale` so the canvas stays under about 16 million pixels (iOS Safari's limit). A map too spread out for even 0.5x throws `ExportTooLargeError`. `App.exportImage` then opens the download modal with no image (`blob: null` plus the error text), PNG disabled and JSON still downloadable. The same happens if the browser can't draw the image.
- The top bar hides Undo/Redo below 768px (`md`), so `App` renders `FloatingHistory` there, switched with `useMediaQuery('(max-width: 767px)')` rather than CSS. That keeps a single "Undo" button in the DOM (tests query by name). The same `isPhone` check moves Download, Clear map and the theme toggle from the top bar into the maps drawer, to leave room for the map name. To test the phone layout, override `window.matchMedia` (see the "floating undo/redo" tests in `App.test.tsx`).
- `useKeyboardShortcuts` ignores keys while an input or textarea is focused (Escape blurs it), and ignores all of them while its `disabled` argument is true (an export is running) or anything with `aria-modal="true"` is in the DOM. Only mount a `Modal` while it is open, and leave its Escape to `Modal`.
- The local adapter keeps uploads inside localStorage, which is about 5 MB in total. Uploads are images only: files over 5 MB are rejected, the rest are resized to 1280px and re-encoded as JPEG to fit 1.5 MB. Video and PDF are links, not uploads. A real backend should implement `upload()` against object storage and return a `url` (and teach `importPlan.ts` to accept those hosted items).

## Extension points

See `Skills.md` for step-by-step recipes: adding a step type, a storage backend, a map action, a panel section, a keyboard shortcut, or a new data field (which must also be taught to the importer).
