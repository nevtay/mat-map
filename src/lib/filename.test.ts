import { toFilename } from "./filename";
import { wrapText } from "./exportPng";

describe("toFilename", () => {
  it("slugifies map names", () => {
    expect(toFilename("Closed Guard: Chain (v2)!", "png")).toBe(
      "closed-guard-chain-v2.png",
    );
  });
  it("falls back when nothing usable is left", () => {
    expect(toFilename("???", "png")).toBe("mat-map.png");
  });
});

describe("wrapText", () => {
  const measure = (t: string) => t.length * 10;
  it("wraps on word boundaries", () => {
    expect(wrapText("HIP BUMP SWEEP", 90, measure)).toEqual([
      "HIP BUMP",
      "SWEEP",
    ]);
  });
  it("keeps a long single word on its own line", () => {
    expect(wrapText("OMOPLATAAAAAA", 50, measure)).toEqual(["OMOPLATAAAAAA"]);
  });
});
