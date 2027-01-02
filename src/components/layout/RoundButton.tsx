import type { ReactNode } from "react";

/** Round button floating above the zoom controls, with a tooltip on hover and keyboard focus. */
export function RoundButton({
  label,
  offset = 0,
  onClick,
  children,
}: {
  /** Both the button's accessible name and its tooltip. */
  label: string;
  /** Pixels to the right of the first button. */
  offset?: number;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="mm-tip-anchor absolute z-20 select-none"
      style={{
        left: `calc(max(16px, env(safe-area-inset-left, 0px)) + ${offset}px)`,
        // Clears the zoom controls: their 16px offset, 48px height and a 10px gap.
        bottom: "calc(74px + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className="mm-bar nm-press grid h-11 w-11 place-items-center rounded-full bg-base shadow-nm transition-transform duration-300 hover:scale-110 motion-reduce:transition-none"
      >
        {children}
      </button>
      <span
        className="mm-tip mm-bar absolute bottom-full left-0 mb-2.5 whitespace-nowrap rounded-lg bg-base px-3 py-1.5 text-xs font-semibold shadow-nm"
        aria-hidden="true"
      >
        {label}
      </span>
    </div>
  );
}
