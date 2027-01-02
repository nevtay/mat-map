import { hostOf, MEDIA_TYPE_LABEL, mediaSrc, safeHref } from "@/lib/media";
import type { MediaItem } from "@/types";

export function MediaCard({
  media,
  onRemove,
  onView,
}: {
  media: MediaItem;
  /** Left out where the media can't be removed. */
  onRemove?: () => void;
  onView: () => void;
}) {
  const src = mediaSrc(media);
  let body;
  if (media.kind === "upload" && media.type === "image") {
    body = (
      <button
        type="button"
        onClick={onView}
        className="block w-full"
        aria-label={`View ${media.name}`}
      >
        <img
          src={src}
          alt={media.name}
          className="aspect-[4/3] w-full rounded-xl object-cover"
        />
      </button>
    );
  } else if (media.kind === "upload" && media.type === "video") {
    body = (
      <video
        src={src}
        controls
        preload="metadata"
        className="aspect-[4/3] w-full rounded-xl bg-black object-cover"
      />
    );
  } else {
    body = (
      <a
        href={safeHref(src)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex aspect-[4/3] w-full flex-col justify-between rounded-xl p-3 shadow-nm-in-sm"
      >
        <span className="label" style={{ fontSize: 9.5 }}>
          {MEDIA_TYPE_LABEL[media.type]}
        </span>
        <span
          className="text-xs font-semibold text-accent"
          style={{ overflowWrap: "anywhere" }}
        >
          {media.kind === "url" ? hostOf(media.url) : media.name} ↗
        </span>
      </a>
    );
  }

  return (
    <li className="min-w-0 rounded-2xl p-2 shadow-nm-sm">
      {body}
      <div className="mt-1.5 flex items-center justify-between gap-1 px-1">
        <span className="truncate text-[11px] text-ink2" title={media.name}>
          {media.name}
        </span>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="shrink-0 rounded-full px-1.5 text-xs text-ink3 hover:text-danger"
            aria-label={`Remove ${media.name}`}
          >
            ✕
          </button>
        )}
      </div>
    </li>
  );
}
