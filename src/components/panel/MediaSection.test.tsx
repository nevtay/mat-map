import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MediaItem } from "@/types";
import { MediaSection } from "./MediaSection";

const setup = (media: MediaItem[] = []) => {
  const props = {
    onAdd: jest.fn(),
    onRemove: jest.fn(),
    onUpload: jest.fn(),
    onError: jest.fn(),
  };
  render(<MediaSection media={media} {...props} />);
  return props;
};

describe("MediaSection", () => {
  it("adds a pasted link and clears the field", async () => {
    const { onAdd } = setup();
    const input = screen.getByLabelText("Media link");
    await userEvent.type(input, "youtu.be/abc{Enter}");
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "url",
        type: "video",
        url: "https://youtu.be/abc",
      }),
    );
    expect(input).toHaveValue("");
  });

  it("reports an invalid link", async () => {
    const { onAdd, onError } = setup();
    await userEvent.type(screen.getByLabelText("Media link"), "not a link");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAdd).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/web link/));
  });

  it("passes chosen files to onUpload", async () => {
    const { onUpload } = setup();
    const file = new File(["x"], "clip.png", { type: "image/png" });
    await userEvent.upload(screen.getByTestId("file-input"), file);
    expect(onUpload).toHaveBeenCalledWith([file]);
  });

  it("lists media and removes an item", async () => {
    const { onRemove } = setup([
      {
        id: "m1",
        kind: "url",
        type: "link",
        name: "example.com/guide",
        url: "https://example.com/guide",
      },
    ]);
    expect(screen.getByRole("link", { name: /example\.com/ })).toHaveAttribute(
      "href",
      "https://example.com/guide",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Remove example.com/guide" }),
    );
    expect(onRemove).toHaveBeenCalledWith("m1");
  });

  it("shows the empty state", () => {
    setup();
    expect(screen.getByText(/No media yet/)).toBeInTheDocument();
  });
});
