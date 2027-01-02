import { compressImage } from "@/lib/imageCompress";
import { createMap } from "@/lib/mapFactory";
import { LocalStorageAdapter } from "./localStorageAdapter";
import { StorageFullError } from "./StorageAdapter";

jest.mock("@/lib/imageCompress");

const mockCompressImage = compressImage as jest.MockedFunction<
  typeof compressImage
>;

describe("LocalStorageAdapter", () => {
  beforeEach(() => {
    mockCompressImage.mockReset();
  });

  it("saves, lists, updates and removes maps", async () => {
    const store = new LocalStorageAdapter("test.maps");
    const m = createMap("Guard");
    await store.save(m);
    await store.save({ ...m, name: "Guard v2" });
    expect(await store.list()).toEqual([
      expect.objectContaining({ id: m.id, name: "Guard v2" }),
    ]);
    await store.remove(m.id);
    expect(await store.list()).toEqual([]);
  });

  it("throws StorageFullError when the browser has no room left", async () => {
    const setItem = jest
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("quota exceeded", "QuotaExceededError");
      });
    try {
      await expect(
        new LocalStorageAdapter("test.maps").save(createMap("Big")),
      ).rejects.toBeInstanceOf(StorageFullError);
    } finally {
      setItem.mockRestore();
    }
  });

  it("ignores corrupt data", async () => {
    localStorage.setItem("test.maps", "{not json");
    expect(await new LocalStorageAdapter("test.maps").list()).toEqual([]);
  });

  it("compresses image uploads and inlines the result", async () => {
    mockCompressImage.mockResolvedValue(
      new Blob(["compressed"], { type: "image/jpeg" }),
    );
    const store = new LocalStorageAdapter("test.maps");
    const ok = await store.upload(
      new File(["original bytes"], "grip.png", { type: "image/png" }),
    );
    expect(ok).toMatchObject({
      kind: "upload",
      type: "image",
      name: "grip.png",
    });
    expect(ok.dataUrl).toMatch(/^data:image\/jpeg;base64,/);
    expect(mockCompressImage).toHaveBeenCalledWith(expect.any(File), {
      maxDimension: 1280,
      targetBytes: expect.any(Number),
    });
  });

  it("rejects an image that still cannot fit under the cap after compression", async () => {
    mockCompressImage.mockRejectedValue(
      new Error(
        "Couldn’t shrink this image below 1.5 MB — try a smaller photo.",
      ),
    );
    const store = new LocalStorageAdapter("test.maps");
    await expect(
      store.upload(new File(["x"], "huge.png", { type: "image/png" })),
    ).rejects.toThrow(/shrink this image/);
  });

  it("rejects files over 5 MB outright, before any processing", async () => {
    const store = new LocalStorageAdapter("test.maps");
    const huge = new File(["x".repeat(6 * 1024 * 1024)], "huge.png", {
      type: "image/png",
    });
    await expect(store.upload(huge)).rejects.toThrow(/5 MB/);
    expect(mockCompressImage).not.toHaveBeenCalled();
  });

  it("rejects video uploads, pointing at links instead", async () => {
    const store = new LocalStorageAdapter("test.maps");
    await expect(
      store.upload(new File(["x"], "roll.mp4", { type: "video/mp4" })),
    ).rejects.toThrow(/paste a YouTube/);
  });

  it("rejects PDFs and other unsupported file types", async () => {
    const store = new LocalStorageAdapter("test.maps");
    await expect(
      store.upload(new File(["x"], "notes.pdf", { type: "application/pdf" })),
    ).rejects.toThrow(/paste a link/);
    await expect(
      store.upload(new File(["x"], "a.txt", { type: "text/plain" })),
    ).rejects.toThrow(/paste a link/);
    expect(mockCompressImage).not.toHaveBeenCalled();
  });
});
