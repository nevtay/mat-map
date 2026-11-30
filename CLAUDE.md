# Mat Map

A mind-map app for Brazilian jiu-jitsu. Users chain positions, sweeps, passes and submissions as **steps**, link them with **connections** (labelled with the partner's reaction that triggers the branch), and attach notes and media to each step. Maps are renamable, exportable as PNG, and themed light/dark in a neumorphic style.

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
npm run import-link -- docs/example-map.json   # print an import link for a map JSON
```

Run `npm run typecheck && npm test` before calling a change done.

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
    constants.ts         zoom limits, debounce, storage keys, schema version
  lib/                   pure helpers, no React
    geometry.ts          card border points, bezier connections, bounds
    viewport.ts          zoom-around-point, screen↔world, fit-to-screen
    mapFactory.ts        createMap/createStep/createConnection/cloneMap/migrate/example map
    media.ts             URL parsing + classification, mime → media type
    exportPng.ts         draws the map to a <canvas> → PNG Blob (no DOM screenshot)
    importMap.ts         parseImport(): agent authoring format or stored maps → validated MindMaps
    importLink.ts        #map= / #mapz= / ?src= import links (base64url, deflate-raw, fetch)
    autoLayout.ts        positions for imported steps without x/y
    agentPrompt.ts       the copyable prompt shown by the top bar's "For agents" button
    filename.ts, download.ts, cssVar.ts, ids.ts, math.ts
  state/
    mapReducer.ts        pure edits to ONE map (MapAction union)
    libraryReducer.ts    all maps + current id + undo/redo history
    MapStoreContext.tsx  useMapStore(): reducer + load/save through the StorageAdapter
    EditorContext.tsx    useEditor(): selection, tap-to-connect, drawer, delete-confirm (not saved)
    ToastContext.tsx     useToast()
  storage/
    StorageAdapter.ts    interface every backend implements
    localStorageAdapter.ts  default: one localStorage key, uploads inlined as data URLs
  hooks/                 useTheme, useViewport, useNodeSizes, useMapActions, useKeyboardShortcuts, useInert, useImport
  components/
    ui/                  NeuButton, Icon, Section (primitives)
    layout/              TopBar, ZoomControls, Modal, ExportPreview, AgentsModal
    canvas/              MindMapCanvas (all pointer gestures), StepCard, ConnectionLayer, EmptyState, LinkHint
    drawer/              MapDrawer, MapListItem, ImportDialog
    panel/               DetailsPanel → StepEditor | ConnectionEditor, CategoryPicker, MediaSection, MediaCard, ConnectionsList
  test/                  setupTests.ts, renderWithProviders.tsx (MemoryAdapter), styleStub.ts
public/map.schema.json   JSON Schema for the import format (served at /mat-map/map.schema.json)
docs/agent-import.md     how an agent writes a map and builds an import link; example-map.json
scripts/make-import-link.mjs   npm run import-link -- file.json [--compress] [--base url]
```

Tests sit next to the code they cover (`*.test.ts(x)`). Import with the `@/` alias (maps to `src/`).

## How data flows

1. Components call `apply(action, history?)` from `useMapStore()`.
2. `libraryReducer` runs `mapReducer` on the open map, stamps `updatedAt` and records undo history.
3. `MapStoreProvider` notices changed map objects (by reference) and saves each through the adapter after `SAVE_DEBOUNCE_MS`. Maps that disappear are removed.

History modes passed to `apply`:
- `'push'` (default): one undo step.
- `{ key }`: consecutive edits with the same key merge (typing). Call `endGroup()` on blur.
- `'skip'`: no undo step (viewport, mid-drag moves). A drag calls `checkpoint()` once on the first move.

Never mutate a map. Reducers return new objects; persistence relies on reference changes.

## Conventions

- **Styling:** Tailwind utilities using the token colours (`bg-base`, `text-ink2`, `text-accent`, `shadow-nm`, `shadow-nm-in-sm`). Never hard-code a hex colour in a component. Add a token to all three blocks in `index.css` (`:root`, the dark media query, `[data-theme='dark']`) and, if needed, to `tailwind.config.ts`.
- **Neumorphism:** raised = `shadow-nm*`, pressed/inputs = `shadow-nm-in*`, buttons get `nm-press`. Primary actions use `.btn-primary` (purple → black gradient).
- **Typography:** headings use `.display` (Big Shoulders Display, uppercase). Labels use `.label` (IBM Plex Mono, uppercase, tracked). Body text is Figtree.
- **Canvas:** step cards are absolutely positioned at their centre (`x`, `y` in world coordinates) inside a transformed layer. Pointer logic is delegated through `data-node`, `data-handle`, `data-edge`, `data-elabel` (a connection's trigger label/waypoint dot, draggable to bend its curve) and `data-overlay` attributes in `MindMapCanvas`. Keep those attributes when restyling.
- **Card sizes:** `StepCard` reports its size to `useNodeSizes`. Connections, fit-to-screen and PNG export read it. jsdom reports 0, so the default size from `constants.ts` is used in tests.
- **Copy:** plain, direct, BJJ vocabulary ("step", "connection", "trigger"). Deletions confirm in-page; there are no `window.confirm` dialogs.
- **Accessibility:** every input has a label, icon buttons have `aria-label`, hidden drawers are `inert` (via `useInert`), and focus rings come from `:focus-visible`.
- **Tests:** query by role and label (RTL), not by class. Use `renderWithProviders` + `MemoryAdapter` for anything touching the store. Canvas clicks need `fireEvent.pointerDown`/`pointerUp` (see `App.test.tsx`).

## Gotchas

- Schema changes: bump `SCHEMA_VERSION` and teach `migrate()` in `lib/mapFactory.ts` to upgrade old data. Add a test.
- `exportPng.ts` reads colours from CSS variables at export time, so the PNG matches the active theme. New visual elements on cards must also be drawn there.
- `useKeyboardShortcuts` ignores keys while an input or textarea is focused (Escape blurs it).
- Import links put the map in the URL hash (`#map=`), which never reaches the server. The app clears it after importing so a refresh doesn't import again. Imported maps always get a new id.
- `src/lib/importLink.test.ts` runs in Jest's Node environment (for `CompressionStream`), so `setupTests.ts` guards its DOM-only parts.
- The local adapter keeps uploads inside localStorage, which is about 5 MB in total. A real backend should implement `upload()` against object storage and return a `url`.

## Extension points

See `Skills.md` for step-by-step recipes: adding a step type, a storage backend, a map action, a panel section, or a keyboard shortcut.
