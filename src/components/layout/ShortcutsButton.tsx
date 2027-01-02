import { RoundButton } from "./RoundButton";

/** Round "?" floating above the zoom controls. */
export function ShortcutsButton({ onClick }: { onClick: () => void }) {
  return (
    <RoundButton label="Keyboard shortcuts" onClick={onClick}>
      <span className="display text-2xl font-extrabold">?</span>
    </RoundButton>
  );
}
