import { useEffect, useState } from "react";
import { NeuButton } from "@/components/ui/NeuButton";
import { Modal } from "./Modal";

/**
 * Shown after export: the image, plus download buttons for the PNG and the map's JSON file.
 * When there is no image (`blob` is null), `error` says why, the PNG button is disabled and the JSON one still works.
 */
export function ExportPreview({
  blob,
  error,
  name,
  onDownload,
  onDownloadJson,
  onClose,
}: {
  blob: Blob | null;
  error?: string;
  name: string;
  onDownload: () => void;
  onDownloadJson: () => void;
  onClose: () => void;
}) {
  // Made and freed in the same effect, so StrictMode's extra cleanup can't leave the image pointing at a dead address.
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
      setUrl(null);
    };
  }, [blob]);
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
              disabled={!blob}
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
        {blob ? (
          <div className="min-h-0 flex-1 overflow-auto rounded-2xl p-2 shadow-nm-in-sm">
            {url && (
              <img
                src={url}
                alt={`Preview of ${name}`}
                className="mx-auto block h-auto max-h-[60vh] w-auto max-w-full object-contain"
              />
            )}
          </div>
        ) : (
          <p
            role="alert"
            className="rounded-2xl p-4 text-sm text-ink2 shadow-nm-in-sm"
          >
            {error ?? "The image isn't available."} You can still download the
            JSON file.
          </p>
        )}
      </div>
    </Modal>
  );
}
