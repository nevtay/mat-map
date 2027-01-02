import { NeuButton } from "@/components/ui/NeuButton";
import { Modal } from "./Modal";

/** Confirms deleting a step (and every connection touching it) before doing it. */
export function DeleteStepModal({
  name,
  onConfirm,
  onClose,
}: {
  name: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal label="Delete step" onClose={onClose}>
      <div className="w-full max-w-sm rounded-[28px] bg-base p-5 shadow-nm-lg">
        <p className="label">Delete step</p>
        <h2 className="display text-2xl font-extrabold uppercase">
          {name || "Untitled step"}
        </h2>
        <p className="mt-3 text-sm text-ink2">
          Delete this step and its links?
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <NeuButton
            variant="pill"
            className="px-4 py-2 text-sm"
            onClick={onClose}
            data-autofocus
          >
            No
          </NeuButton>
          <NeuButton
            variant="pill-danger"
            className="px-4 py-2 text-sm"
            onClick={onConfirm}
          >
            Yes
          </NeuButton>
        </div>
      </div>
    </Modal>
  );
}
