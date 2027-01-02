// Run with: node --test ".claude/skills/mat-map/scripts/*.test.mjs"
import assert from "node:assert/strict";
import { test } from "node:test";
import { readCaptions } from "./captions.mjs";
import { layout } from "./layout.mjs";
import { clock, linkAt, readOutline, toSeconds } from "./outline.mjs";

const TYPES = ["position", "guard", "sweep", "sub"];
const read = (outline) => readOutline(outline, TYPES, () => "video");
const step = (id, extra = {}) => ({ id, title: id, type: "guard", ...extra });
// A straight line is enough to exercise the layout without the app's curves.
const straight = (a, _as, b, _bs, bend) => {
  const mid = bend ?? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return { p1: a, c1: mid, c2: mid, p2: b, mid };
};

test("reads times", () => {
  assert.equal(toSeconds("12:34"), 754);
  assert.equal(toSeconds("1:02:03"), 3723);
  assert.equal(toSeconds(90.7), 90);
  assert.equal(toSeconds("soon"), null);
  assert.equal(toSeconds("1:75"), null);
  assert.equal(clock(3723), "1:02:03");
  assert.equal(clock(62), "1:02");
});

test("links to a moment in a video", () => {
  assert.equal(
    linkAt("https://www.youtube.com/watch?v=abc&t=5", 62),
    "https://www.youtube.com/watch?v=abc&t=62s",
  );
  assert.equal(
    linkAt("https://youtu.be/abc", 62),
    "https://youtu.be/abc?t=62s",
  );
  assert.equal(linkAt("https://vimeo.com/1", 62), "https://vimeo.com/1#t=62s");
  assert.equal(linkAt("https://example.com/v", 62), "https://example.com/v");
});

test("reports every outline problem at once", () => {
  const { errors } = read({
    name: "x",
    steps: [
      step("a", { type: "choke", at: "1:00" }),
      step("a", { note: "typo" }),
      step("b", { links: [{ url: "javascript:alert(1)" }] }),
    ],
    connections: [
      { from: "a", to: "a" },
      { from: "a", to: "zzz" },
      { from: "a", to: "b" },
      { from: "a", to: "b" },
    ],
  });
  for (const expected of [
    /"choke" is not one of/,
    /needs a "source"/,
    /used twice/,
    /unknown field "note"/,
    /http\(s\)/,
    /connect to itself/,
    /no step has the id "zzz"/,
    /already connected/,
  ])
    assert.ok(
      errors.some((e) => expected.test(e)),
      `missing ${expected}`,
    );
});

test("turns an outline into steps with timed links", () => {
  const out = read({
    name: "x",
    source: { url: "https://youtu.be/abc", title: "Clip" },
    steps: [step("a", { at: "1:02" }), step("b"), step("alone")],
    connections: [{ from: "a", to: "b", when: "they stand" }],
  });
  assert.deepEqual(out.errors, []);
  assert.equal(out.steps[0].media[0].url, "https://youtu.be/abc?t=62s");
  assert.equal(out.steps[0].media[0].name, "1:02 · Clip");
  assert.deepEqual(out.links, [{ from: "a", to: "b", label: "they stand" }]);
  assert.match(out.warnings.join(), /"alone" isn't connected/);
});

test("lays out loops, two-way links and skips without overlapping cards", () => {
  const ids = ["a", "b", "c", "d", "e", "f", "g", "solo"];
  const links = [
    "ab",
    "ac",
    "ad",
    "be",
    "ce",
    "de",
    "ef",
    "af",
    "fa",
    "eb",
    "fg",
  ];
  const steps = ids.map((id) => step(id, { title: `Step named ${id}` }));
  const run = () =>
    layout(
      steps,
      links.map(([from, to]) => ({ from, to, label: "they do something" })),
      straight,
    );
  const { positions, bends } = run();
  assert.equal(bends.length, links.length);
  const cards = [...positions.values()];
  for (const [i, a] of cards.entries()) {
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y));
    for (const b of cards.slice(i + 1))
      assert.ok(
        Math.abs(a.x - b.x) >= (a.w + b.w) / 2 ||
          Math.abs(a.y - b.y) >= (a.h + b.h) / 2,
        "cards overlap",
      );
  }
  assert.ok(positions.get("a").x < positions.get("b").x);
  assert.ok(positions.get("b").x < positions.get("f").x);
  assert.deepEqual(run(), { positions, bends, clashes: run().clashes });
});

test("removes the repeats and tags from scrolling captions", () => {
  const vtt = [
    "WEBVTT",
    "Kind: captions",
    "",
    "00:00:01.000 --> 00:00:03.000 align:start",
    " ",
    "grab<00:00:02.000><c> the</c> ankles",
    "",
    "00:00:03.000 --> 00:00:03.010",
    "grab the ankles",
    " ",
    "",
    "00:00:20.000 --> 00:00:22.000",
    "grab the ankles",
    "hips &amp; knees",
    "",
  ].join("\n");
  assert.equal(
    readCaptions(vtt),
    "[0:01] grab the ankles\n[0:20] hips & knees",
  );
});

test("reads srt captions", () => {
  assert.equal(
    readCaptions("1\r\n01:00:05,000 --> 01:00:07,000\r\nsweep\r\n\r\n2\r\n"),
    "[1:00:05] sweep",
  );
});
