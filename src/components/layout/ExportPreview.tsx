import { useEffect, useMemo } from "react";
import { NeuButton } from "@/components/ui/NeuButton";
import { Modal } from "./Modal";

/** Shown after export: the image, plus download buttons for the PNG and the map's JSON file. */
export function ExportPreview({
  blob,
  name,
  onDownload,
  onDownloadJson,
  onClose,
}: {
  blob: Blob;
  name: string;
  onDownload: () => void;
  onDownloadJson: () => void;
  onClose: () => void;
}) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <Modal label={`${name} image`} onClose={onClose}>
      <div className="flex max-h-full w-full max-w-3xl flex-col rounded-[28px] bg-base p-5 shadow-nm-lg">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="label">Export</p>
            <h2 className="display text-3xl font-extrabold uppercase">
              {name}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <NeuButton
              variant="primary"
              className="px-4 py-2 text-sm"
              onClick={onDownload}
            >
              Download PNG
            </NeuButton>
            <NeuButton
              variant="pill"
              className="px-4 py-2 text-sm"
              onClick={onDownloadJson}
            >
              Download JSON
            </NeuButton>
            <NeuButton
              className="h-9 w-9 rounded-xl"
              onClick={onClose}
              aria-label="Close"
            >
              ✕
            </NeuButton>
          </div>
        </div>
      </div>
    </Modal>
  );
}
