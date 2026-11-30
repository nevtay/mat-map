#!/usr/bin/env node
// Prints a Mat Map import link for a map JSON file (or stdin).
//   npm run import-link -- docs/example-map.json
//   npm run import-link -- map.json --compress --base http://localhost:5173/mat-map/
//   cat map.json | npm run import-link --silent
// The app validates the map when the link is opened; this only checks it is JSON with steps or nodes.
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

const DEFAULT_BASE = 'https://nevtay.github.io/mat-map/';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--base');

if (flag('--help')) {
  console.log('Usage: npm run import-link -- [file.json] [--compress] [--base <app url>]');
  process.exit(0);
}

const text = readFileSync(file ?? 0, 'utf8');
let data;
try {
  data = JSON.parse(text);
} catch (e) {
  console.error(`Not valid JSON: ${e.message}`);
  process.exit(1);
}
const looksRight = Array.isArray(data?.steps) || Array.isArray(data?.nodes) || (Array.isArray(data) && data.every((m) => Array.isArray(m?.nodes)));
if (!looksRight) {
  console.error('Expected a map with "steps" and "connections", or a saved map with "nodes" and "edges".');
  process.exit(1);
}

const json = JSON.stringify(data);
const b64url = (buf) => buf.toString('base64url');
const url = new URL(option('--base') ?? DEFAULT_BASE);
url.search = '';
url.hash = flag('--compress') ? `mapz=${b64url(deflateRawSync(Buffer.from(json)))}` : `map=${b64url(Buffer.from(json))}`;
console.log(url.href);
