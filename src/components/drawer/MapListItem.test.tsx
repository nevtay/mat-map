import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMap } from "@/lib/mapFactory";
import { MapListItem } from "./MapListItem";

describe("MapListItem", () => {
  it("asks for confirmation before deleting", async () => {
    const onDelete = jest.fn();
    render(
      <MapListItem
        map={createMap("Leg locks")}
        current={false}
        onOpen={jest.fn()}
        onRename={jest.fn()}
        onDuplicate={jest.fn()}
        onDelete={onDelete}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Delete Leg locks" }),
    );
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Keep" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Delete Leg locks" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Delete permanently" }),
    );
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("shows step and link counts", () => {
    render(
      <MapListItem
        map={createMap("Empty")}
        current
        onOpen={jest.fn()}
        onRename={jest.fn()}
        onDuplicate={jest.fn()}
        onDelete={jest.fn()}
      />,
    );
    expect(screen.getByText(/0 steps · 0 links/)).toBeInTheDocument();
  });
});
