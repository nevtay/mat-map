import { NeuButton } from "@/components/ui/NeuButton";
import { Modal } from "./Modal";

/** Confirms wiping every step and connection off the current map before doing it. */
export function ClearMapModal({
  name,
  onConfirm,
  onClose,
}: {
  name: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal label="Clear map" onClose={onClose}>
      <div className="w-full max-w-sm rounded-[28px] bg-base p-5 shadow-nm-lg">
        <p className="label">Clear map</p>
        <h2 className="display text-2xl font-extrabold uppercase">
          {name || "Untitled map"}
        </h2>
        <p className="mt-3 text-sm text-ink2">
          This removes every step and connection from this map. You can undo it
          right after with the Undo button.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <NeuButton
            variant="pill"
            className="px-4 py-2 text-sm"
            onClick={onClose}
            data-autofocus
          >
            Cancel
          </NeuButton>
          <NeuButton
            variant="pill-danger"
            className="px-4 py-2 text-sm"
            onClick={onConfirm}
          >
            Clear everything
          </NeuButton>
        </div>
      </div>
    </Modal>
  );
}
