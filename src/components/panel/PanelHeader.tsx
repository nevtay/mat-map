import { Icon } from "@/components/ui/Icon";
import { NeuButton } from "@/components/ui/NeuButton";

export function PanelHeader({
  label,
  onClose,
}: {
  label: string;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 mb-2">
      <p className="label pt-0.5 md:pt-1">{label}</p>
      <NeuButton
        className="h-7 w-7 shrink-0 rounded-lg md:h-9 md:w-9 md:rounded-xl"
        onClick={onClose}
        aria-label="Close details"
      >
        <Icon name="close" size={14} />
      </NeuButton>
    </div>
  );
}
