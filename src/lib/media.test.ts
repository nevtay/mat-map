import {
  classifyUrl,
  fileMediaType,
  hostOf,
  mediaFromUrl,
  parseUserUrl,
  safeHref,
} from "./media";

describe("parseUserUrl", () => {
  it("adds https:// when missing", () => {
    expect(parseUserUrl("youtube.com/watch?v=abc")?.href).toBe(
      "https://youtube.com/watch?v=abc",
    );
  });

  it.each(["", "   ", "not a link", "http://"])("rejects %p", (raw) => {
    expect(parseUserUrl(raw)).toBeNull();
  });
});

describe("classifyUrl", () => {
  it.each([
    ["https://www.youtube.com/watch?v=x", "video"],
    ["https://youtu.be/x", "video"],
    ["https://example.com/clip.MP4", "video"],
    ["https://example.com/a.jpeg", "image"],
    ["https://example.com/notes.pdf", "link"],
    ["https://example.com/blog", "link"],
  ])("%s is %s", (url, type) => {
    expect(classifyUrl(new URL(url))).toBe(type);
  });
});

describe("media records", () => {
  it("builds a readable name from the link", () => {
    const m = mediaFromUrl(new URL("https://www.youtube.com/watch?v=x"));
    expect(m).toMatchObject({
      kind: "url",
      type: "video",
      name: "youtube.com/watch",
    });
  });

  it("only images can be uploaded directly; video and PDF need a link", () => {
    expect(fileMediaType("image/png")).toBe("image");
    expect(fileMediaType("application/pdf")).toBeNull();
    expect(fileMediaType("video/mp4")).toBeNull();
    expect(fileMediaType("text/plain")).toBeNull();
  });

  it("extracts hosts safely", () => {
    expect(hostOf("https://www.bjjfanatics.com/x")).toBe("bjjfanatics.com");
    expect(hostOf("nope")).toBe("link");
    expect(hostOf(undefined)).toBe("");
  });
});

describe("safeHref", () => {
  it("keeps web addresses and drops everything else", () => {
    expect(safeHref("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHref("http://example.com")).toBe("http://example.com");
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref("data:text/html,hi")).toBeUndefined();
    expect(safeHref("nonsense")).toBeUndefined();
  });
});
