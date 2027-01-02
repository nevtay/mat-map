# Mat Map

https://nevtay.github.io/mat-map/

Mind maps for your Brazilian jiu-jitsu game. Chain positions into sweeps, passes and submissions, note what triggers each branch, and attach clips and notes to every step.

## Features

- Steps with a type, notes and media (upload an image, or paste a YouTube/web link). Uploaded images are resized and compressed automatically
- Free-form connections: drag from a step's purple dot, or use **Connect to…**. Label each connection with the partner's reaction
- One connection can fan out to several next steps, and its curve can be dragged to bend around other cards
- Multiple maps: rename, duplicate, delete, plus a starter example
- View mode (the eye button; the pen switches back) to read and move around your maps without changing them
- Pan, zoom, pinch and fit-to-screen, with a **Back to closest map** button if you lose them; undo/redo (floating buttons on phones)
- Clear a map back to empty, with one-step undo
- Download a map as a PNG in the current theme, or as a JSON file
- Import a plan from a JSON file (opens as a new map). Files are checked first, and errors say what to fix
- Light, dark or system theme; neumorphic design

## Getting started

```bash
npm install
npm run dev
```

| Command                | What it does                               |
| ---------------------- | ------------------------------------------ |
| `npm run dev`          | Dev server with hot reload                 |
| `npm run build`        | Typecheck and build to `dist/`             |
| `npm run preview`      | Serve the production build                 |
| `npm test`             | Run the Jest + React Testing Library suite |
| `npm run typecheck`    | TypeScript only                            |
| `npm run format`       | Format the project with Prettier           |
| `npm run format:check` | Report unformatted files                   |

## Shortcuts

| Key                                    | Action                                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------------------------- |
| `N`                                    | Add a step (linked to the selected one)                                                  |
| `Ctrl/Cmd + C`, `Ctrl/Cmd + V`         | Copy the selected step, paste it (works across maps; connections are not copied)         |
| `Delete` / `Backspace`                 | Delete the selected connection (undo brings it back), or ask to delete the selected step |
| `Ctrl/Cmd + Z`, `Shift + Ctrl/Cmd + Z` | Undo, redo                                                                               |
| `Esc`                                  | Cancel connecting, close panels                                                          |
| `?`                                    | Show the shortcuts (also the **?** button above zoom)                                    |
| Double-click the mat                   | Add a step there                                                                         |

Shortcuts are off while a dialog is open (`Esc` closes it) and while a download is being prepared.

## Build a map with Claude Code

The repo includes a `mat-map` skill that turns a YouTube link, a transcript or a chat about your game into a file you can load with **Import plan**. Clone the repo, run `npm install`, open the folder in Claude Code, then type `/mat-map` or ask it to "map this video: <link>".

YouTube links need Python and either `youtube-transcript-api` or `yt-dlp`. The agent asks before installing one. Files it makes go in `maps/`, which git ignores.

The instructions live in `.claude/skills/mat-map/`.

## Storage

Maps are saved in the browser's localStorage by default. To use a backend, implement `StorageAdapter` (`src/storage/StorageAdapter.ts`) and pass it to `<AppProviders adapter={...}>`. See `Skills.md` § 5.

Imported plans are limited to 5 MB, 500 steps and 20 media items per step. Inline images must be ones Mat Map saved itself (JPEG); anything else should be a link.

## Deploying

The app is on GitHub Pages. To deploy, run the **Deploy to GitHub Pages** workflow from the repo's Actions tab; pushing alone doesn't deploy.

`npm run build` outputs a static site in `dist/`, built to be served from `/mat-map/`. To host it somewhere else, change `base` in `vite.config.ts` first.

See `CLAUDE.md` for architecture and conventions, and `Skills.md` for extension recipes.
