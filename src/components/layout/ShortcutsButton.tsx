/** Round "?" floating above the zoom controls. */
export function ShortcutsButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Keyboard shortcuts"
      title="Keyboard shortcuts (?)"
      className="mm-bar nm-press display absolute z-20 grid h-11 w-11 place-items-center rounded-full bg-base text-2xl font-extrabold shadow-nm transition-transform duration-300 hover:scale-110 motion-reduce:transition-none"
      style={{
        left: "max(16px, env(safe-area-inset-left, 0px))",
        // Clears the zoom controls: their 16px offset, 48px height and a 10px gap.
        bottom: "calc(74px + env(safe-area-inset-bottom, 0px))",
      }}
    >
      ?
    </button>
  );
}
