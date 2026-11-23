import { Icon } from '@/components/ui/Icon';
import { NeuButton } from '@/components/ui/NeuButton';

export function PanelHeader({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <p className="label pt-1">{label}</p>
      <NeuButton className="h-9 w-9 shrink-0 rounded-xl" onClick={onClose} aria-label="Close details">
        <Icon name="close" size={16} />
      </NeuButton>
    </div>
  );
}
