import { act, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider, useToast } from "./ToastContext";

function Buttons() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast("Quick note")}>short</button>
      <button onClick={() => toast("Read this advice", { duration: 10000 })}>
        long
      </button>
    </>
  );
}

describe("ToastProvider", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("hides a normal toast after the default duration", () => {
    render(
      <ToastProvider>
        <Buttons />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText("short"));
    expect(screen.getByRole("status")).toHaveTextContent("Quick note");
    act(() => void jest.advanceTimersByTime(3300));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps a toast up for a custom duration", () => {
    render(
      <ToastProvider>
        <Buttons />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText("long"));
    act(() => void jest.advanceTimersByTime(9000));
    expect(screen.getByRole("status")).toHaveTextContent("Read this advice");
    act(() => void jest.advanceTimersByTime(1100));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
