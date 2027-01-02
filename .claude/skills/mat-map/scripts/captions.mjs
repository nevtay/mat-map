#!/usr/bin/env node
// Caption file (.vtt or .srt) → readable transcript with a timestamp every 15 seconds or so.
// Usage: node captions.mjs <captions.vtt> > transcript.txt
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { clock } from "./outline.mjs";

const PARAGRAPH_SECONDS = 15;
const CUE = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,]\d{3}\s+-->/;
const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  nbsp: " ",
  "#39": "'",
  quot: '"',
};

export function readCaptions(text) {
  const spoken = [];
  let at = null;
  let last = "";
  let inCue = false;
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const cue = CUE.exec(raw.trim());
    if (cue) {
      at = Number(cue[1] ?? 0) * 3600 + Number(cue[2]) * 60 + Number(cue[3]);
      inCue = true;
      continue;
    }
    // Only an empty line ends a cue; YouTube puts lines holding one space inside them.
    if (raw === "") inCue = false;
    if (!inCue) continue;
    const line = raw
      .replace(/<[^>]*>/g, "")
      .replace(/&(amp|lt|gt|nbsp|#39|quot);/g, (_, name) => ENTITIES[name])
      .replace(/\s+/g, " ")
      .trim();
    // Auto-captions scroll, so each line is repeated in the next cue.
    if (!line || line === last) continue;
    last = line;
    spoken.push({ at, line });
  }
  const paragraphs = [];
  for (const { at: time, line } of spoken) {
    const open = paragraphs[paragraphs.length - 1];
    if (open && time - open.at < PARAGRAPH_SECONDS) open.text += ` ${line}`;
    else paragraphs.push({ at: time, text: line });
  }
  return paragraphs.map((p) => `[${clock(p.at)}] ${p.text}`).join("\n");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node captions.mjs <captions.vtt>");
    process.exit(1);
  }
  const transcript = readCaptions(await readFile(file, "utf8"));
  if (!transcript) {
    console.error("No captions found in that file.");
    process.exit(1);
  }
  console.log(transcript);
}
