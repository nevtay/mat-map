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
        <div className="mb-3 flex flex-wrap items-start gap-3 sm:items-center">
          <div className="order-1 min-w-0 flex-1">
            <p className="label">Export</p>
            <h2 className="display text-3xl font-extrabold uppercase">
              {name}
            </h2>
          </div>
          <div className="order-3 flex w-full gap-2 sm:order-2 sm:w-auto sm:flex-wrap">
            <NeuButton
              variant="primary"
              className="flex-1 px-4 py-2 text-sm sm:flex-none"
              onClick={onDownload}
            >
              Download PNG
            </NeuButton>
            <NeuButton
              variant="pill"
              className="flex-1 px-4 py-2 text-sm sm:flex-none"
              onClick={onDownloadJson}
            >
              Download JSON
            </NeuButton>
          </div>
          <NeuButton
            className="order-2 h-9 w-9 shrink-0 rounded-xl sm:order-3"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </NeuButton>
        </div>
        <div className="min-h-0 flex-1 overflow-auto rounded-2xl p-2 shadow-nm-in-sm">
          <img
            src={url}
            alt={`Preview of ${name}`}
            className="mx-auto block h-auto max-h-[60vh] w-auto max-w-full object-contain"
          />
        </div>
      </div>
    </Modal>
  );
}
