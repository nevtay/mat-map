import { useState } from "react";
import { NeuButton } from "@/components/ui/NeuButton";
import type { MindMap } from "@/types";

interface Props {
  map: MindMap;
  current: boolean;
  /** View mode: the map can be opened, not renamed, duplicated or deleted. */
  readOnly?: boolean;
  onOpen: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function MapListItem({
  map,
  current,
  readOnly = false,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const date = new Date(map.updatedAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
  const name = map.name || "Untitled map";

  return (
    <li
      className={`rounded-[20px] bg-base p-3.5 ${current ? "shadow-nm-in" : "shadow-nm-sm"}`}
    >
      <button
        type="button"
        className="block w-full text-left"
        onClick={onOpen}
        aria-current={current ? "true" : undefined}
      >
        <span
          className={`display block text-xl font-bold uppercase leading-tight ${current ? "text-accent" : ""}`}
          style={{ overflowWrap: "anywhere" }}
        >
          {name}
        </span>
        <span className="label mt-1 block">
          {map.nodes.length} steps · {map.edges.length} links · {date}
        </span>
      </button>
      {!readOnly && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {confirming ? (
            <>
              <NeuButton
                variant="pill-danger"
                className="px-3 py-1 text-xs"
                onClick={onDelete}
              >
                Delete permanently
              </NeuButton>
              <NeuButton
                variant="pill"
                className="px-3 py-1 text-xs"
                onClick={() => setConfirming(false)}
              >
                Keep
              </NeuButton>
            </>
          ) : (
            <>
              <NeuButton
                variant="pill"
                className="px-3 py-1 text-xs"
                onClick={onRename}
                aria-label={`Rename ${name}`}
              >
                Rename
              </NeuButton>
              <NeuButton
                variant="pill"
                className="px-3 py-1 text-xs"
                onClick={onDuplicate}
                aria-label={`Duplicate ${name}`}
              >
                Duplicate
              </NeuButton>
              <NeuButton
                variant="pill-muted"
                className="px-3 py-1 text-xs"
                onClick={() => setConfirming(true)}
                aria-label={`Delete ${name}`}
              >
                Delete
              </NeuButton>
            </>
          )}
        </div>
      )}
    </li>
  );
}
