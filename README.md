# Mat Map

https://nevtay.github.io/mat-map/

Mind maps for your Brazilian jiu-jitsu game. Chain positions into sweeps, passes and submissions, note what triggers each branch, and attach clips and notes to every step.

## Features

- Steps with a type, notes and media (upload, or paste a YouTube/web link)
- Free-form connections: drag from a step's purple dot, or use **Connect to…**. Label each connection with the partner's reaction
- One connection can fan out to several next steps, and its curve can be dragged to bend around other cards
- Multiple maps: rename, duplicate, delete, plus a starter example
- Pan, zoom, pinch and fit-to-screen; undo/redo
- Clear a map back to empty, with one-step undo
- Download a map as a PNG in the current theme
- Light, dark or system theme; neumorphic design

## Getting started

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Run the Jest + React Testing Library suite |
| `npm run typecheck` | TypeScript only |

## Shortcuts

| Key | Action |
| --- | --- |
| `N` | Add a step (linked to the selected one) |
| `Delete` / `Backspace` | Remove the selected connection, or ask to delete the selected step |
| `Ctrl/Cmd + Z`, `Shift + Ctrl/Cmd + Z` | Undo, redo |
| `Esc` | Cancel connecting, close panels |
| Double-click the mat | Add a step there |

## Storage

Maps are saved in the browser's localStorage by default. To use a backend, implement `StorageAdapter` (`src/storage/StorageAdapter.ts`) and pass it to `<AppProviders adapter={...}>`. See `Skills.md` § 5.

## Deploying

`npm run build` outputs a static site in `dist/`. Any static host works (Vercel, Netlify, GitHub Pages). On Vercel, import the repo; it detects Vite automatically.

See `CLAUDE.md` for architecture and conventions, and `Skills.md` for extension recipes.
