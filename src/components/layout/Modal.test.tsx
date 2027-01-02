import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { Modal } from "./Modal";

function Harness({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <button>Behind</button>
      {open && (
        <Modal label="Test dialog" onClose={() => setOpen(false)}>
          {children}
        </Modal>
      )}
    </>
  );
}

const open = () =>
  userEvent.click(screen.getByRole("button", { name: "Open" }));

describe("Modal focus handling", () => {
  it("moves focus into the dialog, onto the first control by default", async () => {
    render(
      <Harness>
        <button>First</button>
        <button>Second</button>
      </Harness>,
    );
    await open();
    expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
  });

  it("prefers the control marked data-autofocus", async () => {
    render(
      <Harness>
        <button>Delete</button>
        <button data-autofocus>Cancel</button>
      </Harness>,
    );
    await open();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("skips disabled controls", async () => {
    render(
      <Harness>
        <button disabled>Unavailable</button>
        <button>Available</button>
      </Harness>,
    );
    await open();
    expect(screen.getByRole("button", { name: "Available" })).toHaveFocus();
  });

  it("focuses the dialog itself when it has no controls", async () => {
    render(
      <Harness>
        <p>Nothing to press</p>
      </Harness>,
    );
    await open();
    expect(screen.getByRole("dialog", { name: "Test dialog" })).toHaveFocus();
  });

  it("keeps Tab and Shift+Tab inside the dialog, wrapping at the ends", async () => {
    render(
      <Harness>
        <button>First</button>
        <button>Second</button>
      </Harness>,
    );
    await open();
    const first = screen.getByRole("button", { name: "First" });
    const second = screen.getByRole("button", { name: "Second" });

    await userEvent.tab();
    expect(second).toHaveFocus();
    await userEvent.tab();
    expect(first).toHaveFocus();
    expect(screen.getByRole("button", { name: "Behind" })).not.toHaveFocus();

    await userEvent.tab({ shift: true });
    expect(second).toHaveFocus();
  });

  it("pulls focus back in if it was on the dialog container and Shift+Tab is pressed", async () => {
    render(
      <Harness>
        <button>First</button>
        <button>Second</button>
      </Harness>,
    );
    await open();
    screen.getByRole("dialog").focus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Second" })).toHaveFocus();
  });

  it("returns focus to what opened it when it closes", async () => {
    render(
      <Harness>
        <button>First</button>
      </Harness>,
    );
    await open();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });

  it("does not try to refocus an opener that is gone", async () => {
    function Gone() {
      const [stage, setStage] = useState<"idle" | "open" | "closed">("idle");
      return (
        <>
          {stage === "idle" && (
            <button onClick={() => setStage("open")}>Open and vanish</button>
          )}
          {stage === "open" && (
            <Modal label="Gone" onClose={() => setStage("closed")}>
              <button onClick={() => setStage("closed")}>Done</button>
            </Modal>
          )}
        </>
      );
    }
    render(<Gone />);
    await userEvent.click(
      screen.getByRole("button", { name: "Open and vanish" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
