#!/usr/bin/env node
// Outline → plan file that Mat Map's "Import plan" accepts.
// Usage: node build.mjs <outline.json> [plan.json]
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { layout } from "./layout.mjs";
import { readOutline } from "./outline.mjs";

const root = fileURLToPath(new URL("../../../../", import.meta.url));

function stop(message) {
  console.error(message);
  process.exit(1);
}

/** Loads the app's own modules, so types, limits and validation always match the app. */
async function loadApp() {
  let vite;
  try {
    vite = await import("vite");
  } catch {
    stop(`Dependencies are missing. Run "npm install" in ${root} first.`);
  }
  const server = await vite.createServer({
    root,
    // Skips the React plugin, which would start a dependency scan this doesn't need.
    configFile: false,
    resolve: { alias: { "@": `${root}src` } },
    appType: "custom",
    logLevel: "error",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  try {
    const load = (path) => server.ssrLoadModule(`/src/${path}`);
    const [categories, constants, geometry, media, importPlan] =
      await Promise.all([
        load("config/categories.ts"),
        load("config/constants.ts"),
        load("lib/geometry.ts"),
        load("lib/media.ts"),
        load("lib/importPlan.ts"),
      ]);
    return {
      ...categories,
      ...constants,
      ...geometry,
      ...media,
      ...importPlan,
    };
  } finally {
    await server.close();
  }
}

const [input, output] = process.argv.slice(2);
if (!input) stop("Usage: node build.mjs <outline.json> [plan.json]");
const outPath = resolve(
  output ?? input.replace(/(\.outline)?\.json$/i, "") + ".plan.json",
);
if (outPath === resolve(input)) stop("The plan would overwrite the outline.");

let outline;
try {
  outline = JSON.parse(await readFile(input, "utf8"));
} catch (e) {
  stop(`Could not read ${input}: ${e.message}`);
}

const app = await loadApp();
const { errors, warnings, steps, links } = readOutline(
  outline,
  app.CATEGORIES.map((c) => c.id),
  app.classifyUrl,
);
if (errors.length)
  stop(
    `The outline has ${errors.length} problem(s):\n- ${errors.join("\n- ")}`,
  );

const placed = layout(steps, links, app.edgeGeometry);
const now = Date.now();
const plan = {
  id: "plan",
  v: app.SCHEMA_VERSION,
  name: outline.name.trim(),
  createdAt: now,
  updatedAt: now,
  nodes: steps.map((s) => {
    const { x, y } = placed.positions.get(s.id);
    return { ...s, x, y };
  }),
  edges: links.map((l, i) => ({
    id: `connection-${i + 1}`,
    from: l.from,
    to: [l.to],
    label: l.label,
    ...(placed.bends[i] && { waypoints: { [l.to]: placed.bends[i] } }),
  })),
  vp: null, // the app fits the map to the screen when it opens
};

const text = JSON.stringify(plan, null, 2);
try {
  app.parsePlan(text);
} catch (e) {
  stop(`Mat Map would reject this plan: ${e.message}`);
}
if (Buffer.byteLength(text) > app.IMPORT_MAX_BYTES)
  stop("The plan is over the app's import size limit.");
await writeFile(outPath, text);

for (const w of warnings) console.log(`Warning: ${w}`);
if (placed.clashes)
  console.log(
    `Warning: ${placed.clashes} connection(s) still overlap something. Fewer cross-links would read better.`,
  );
console.log(
  `Wrote ${outPath} (${steps.length} steps, ${links.length} connections). It passes Mat Map's import check.`,
);
