import { useRef, useState } from "react";
import { Modal } from "@/components/layout/Modal";
import { Icon } from "@/components/ui/Icon";
import { NeuButton } from "@/components/ui/NeuButton";
import { Section } from "@/components/ui/Section";
import { LOCAL_MEDIA_MAX_BYTES } from "@/config/constants";
import { mediaFromUrl, mediaSrc, parseUserUrl } from "@/lib/media";
import type { MediaItem } from "@/types";
import { MediaCard } from "./MediaCard";

const MAX_UPLOAD_MB = LOCAL_MEDIA_MAX_BYTES / (1024 * 1024);

interface Props {
  media: MediaItem[];
  /** View mode: show the media with nothing to add or remove. */
  readOnly?: boolean;
  onAdd?: (m: MediaItem) => void;
  onRemove?: (id: string) => void;
  onUpload?: (files: File[]) => void;
  onError?: (message: string) => void;
}

export function MediaSection({
  media,
  readOnly = false,
  onAdd,
  onRemove,
  onUpload,
  onError,
}: Props) {
  const [url, setUrl] = useState("");
  const [viewing, setViewing] = useState<MediaItem | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const addUrl = () => {
    if (!url.trim()) return;
    const parsed = parseUserUrl(url);
    if (!parsed) {
      onError?.("That doesn’t look like a web link.");
      return;
    }
    onAdd?.(mediaFromUrl(parsed));
    setUrl("");
  };

  return (
    <Section
      title="Media"
      action={
        !readOnly && (
          <NeuButton
            variant="pill-accent"
            className="flex items-center gap-1 px-3 py-1 text-xs"
            onClick={() => fileInput.current?.click()}
          >
            <Icon name="plus" size={12} strokeWidth={2.4} />
            Add media
          </NeuButton>
        )
      }
    >
      {!readOnly && (
        <>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            data-testid="file-input"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (files.length) onUpload?.(files);
            }}
          />
          <div className="mb-3 flex gap-2">
            <label htmlFor="media-url" className="sr-only">
              Media link
            </label>
            <input
              id="media-url"
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addUrl();
                }
              }}
              placeholder="Paste a YouTube or web link"
              className="min-w-0 flex-1 rounded-2xl bg-transparent px-3 py-2 text-sm shadow-nm-in-sm outline-none placeholder:text-ink3 focus:shadow-nm-in"
            />
            <NeuButton
              variant="pill"
              className="shrink-0 rounded-2xl px-3 text-sm font-semibold"
              onClick={addUrl}
            >
              Add
            </NeuButton>
          </div>
          <p className="mb-3 text-xs text-ink3">
            Upload images up to {MAX_UPLOAD_MB} MB (compressed to fit). Paste a
            link for video, PDFs or other files.
          </p>
        </>
      )}

      {media.length ? (
        <ul className="grid grid-cols-2 gap-3">
          {media.map((m) => (
            <MediaCard
              key={m.id}
              media={m}
              onRemove={readOnly ? undefined : () => onRemove?.(m.id)}
              onView={() => setViewing(m)}
            />
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl px-4 py-3 text-sm text-ink3 shadow-nm-in-sm">
          {readOnly
            ? "No media."
            : "No media yet. Add an image or paste a link."}
        </p>
      )}

      {viewing && (
        <Modal label={viewing.name} onClose={() => setViewing(null)}>
          <div className="relative max-h-full max-w-4xl rounded-[28px] bg-base p-3 shadow-nm-lg">
            <NeuButton
              className="absolute right-5 top-5 h-9 w-9 rounded-xl bg-base"
              onClick={() => setViewing(null)}
              aria-label="Close"
            >
              ✕
            </NeuButton>
            <img
              src={mediaSrc(viewing)}
              alt={viewing.name}
              className="max-h-[80vh] rounded-2xl"
            />
          </div>
        </Modal>
      )}
    </Section>
  );
}
