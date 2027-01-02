import { Icon } from "@/components/ui/Icon";
import { RoundButton } from "./RoundButton";

/** Round button beside the "?": an eye switches to view mode, and the pen there switches back. */
export function ViewModeButton({
  viewOnly,
  onClick,
}: {
  viewOnly: boolean;
  onClick: () => void;
}) {
  return (
    <RoundButton
      label={viewOnly ? "Enable editing" : "Enable view mode"}
      offset={54}
      onClick={onClick}
    >
      <Icon name={viewOnly ? "pencil" : "eye"} size={20} />
    </RoundButton>
  );
}
