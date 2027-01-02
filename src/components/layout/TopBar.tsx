import { useMapStore, type SaveStatus } from "@/state/MapStoreContext";
import type { ThemeChoice } from "@/hooks/useTheme";
import { Icon } from "@/components/ui/Icon";
import { NeuButton } from "@/components/ui/NeuButton";
import { Wordmark } from "@/components/ui/Wordmark";

const STATUS_TEXT: Record<SaveStatus, string> = {
  idle: "",
  saving: "Saving…",
  saved: "Saved",
  error: "Not saved",
};

const RESOLVED_ICON = { light: "sun", dark: "moon" } as const;
const RESOLVED_LABEL = { light: "Light", dark: "Dark" } as const;

interface Props {
  theme: ThemeChoice;
  resolvedTheme: "light" | "dark";
  onCycleTheme: () => void;
  onOpenDrawer: () => void;
  onAddStep: () => void;
  onExport: () => void;
  onClearMap: () => void;
  /** Phones: Download, Clear map and the theme toggle live in the maps menu, leaving room for the map name. */
  compact: boolean;
}

export function TopBar({
  theme,
  resolvedTheme,
  onCycleTheme,
  onOpenDrawer,
  onAddStep,
  onExport,
  onClearMap,
  compact,
}: Props) {
  const {
    map,
    renameMap,
    endGroup,
    undo,
    canUndo,
    redo,
    canRedo,
    saveStatus,
    viewOnly,
  } = useMapStore();

  return (
    <header
      className="gutter pointer-events-none absolute inset-x-0 top-0 z-30"
      style={{ paddingTop: "calc(12px + env(safe-area-inset-top, 0px))" }}
    >
      <div className="mm-bar pointer-events-auto flex items-center gap-2 rounded-[22px] bg-base px-2 py-2 shadow-nm sm:gap-3 sm:px-3">
        <NeuButton
          className="h-9 w-9 shrink-0 sm:h-10 sm:w-10"
          onClick={onOpenDrawer}
          aria-label="Your maps"
          title="Your maps"
        >
          <Icon name="menu" />
        </NeuButton>

        <Wordmark stacked className="h-[26px] w-auto shrink-0 md:hidden" />

        <div className="hidden shrink-0 flex-col leading-none md:flex">
          <Wordmark className="h-4 w-auto self-start" />
          <span className="label mt-1.5" style={{ fontSize: 9 }}>
            BJJ game planner
          </span>
        </div>

        {viewOnly ? (
          <h1 className="display min-w-0 flex-1 truncate px-2.5 text-lg font-bold uppercase tracking-wide md:px-3 md:text-2xl lg:text-[28px]">
            {map?.name || "Untitled map"}
          </h1>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <label htmlFor="map-name" className="sr-only">
                Map name
              </label>
              <input
                id="map-name"
                autoComplete="off"
                placeholder="Name this map"
                value={map?.name ?? ""}
                onChange={(e) => map && renameMap(map.id, e.target.value)}
                onBlur={() => {
                  endGroup();
                  if (map && !map.name.trim())
                    renameMap(map.id, "Untitled map");
                }}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className="display w-full min-w-0 rounded-2xl bg-transparent px-2.5 py-1 text-lg font-bold uppercase tracking-wide shadow-nm-in-sm outline-none placeholder:text-ink3 focus:shadow-nm-in md:px-3 md:py-1.5 md:text-2xl lg:text-[28px]"
              />
            </div>

            <span
              className="label hidden whitespace-nowrap lg:inline"
              aria-live="polite"
            >
              {STATUS_TEXT[saveStatus]}
            </span>

            <NeuButton
              className="hidden h-10 w-10 shrink-0 md:grid"
              onClick={undo}
              disabled={!canUndo}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
            >
              <Icon name="undo" />
            </NeuButton>
            <NeuButton
              className="hidden h-10 w-10 shrink-0 md:grid"
              onClick={redo}
              disabled={!canRedo}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
            >
              <Icon name="undo" style={{ transform: "scaleX(-1)" }} />
            </NeuButton>
          </>
        )}
        {!compact && !viewOnly && (
          <NeuButton
            className="h-9 w-9 shrink-0 sm:h-10 sm:w-10"
            onClick={onClearMap}
            disabled={!map?.nodes.length}
            aria-label="Clear map"
            title="Clear map"
          >
            <Icon name="trash" />
          </NeuButton>
        )}
        {!compact && (
          <NeuButton
            className="h-9 shrink-0 px-2.5 sm:h-10 sm:px-3"
            onClick={onExport}
            aria-label="Download as image"
            title="Download as image"
          >
            <span className="flex items-center gap-2">
              <Icon name="download" />
              <span className="hidden text-sm font-semibold lg:inline">
                Download
              </span>
            </span>
          </NeuButton>
        )}
        {!compact && (
          <NeuButton
            className="h-9 shrink-0 px-2.5 sm:h-10 sm:px-3"
            onClick={onCycleTheme}
            aria-label={`Theme: ${theme} (currently ${resolvedTheme}). Click to change`}
            title={`Theme: ${theme} (currently ${resolvedTheme})`}
          >
            <span className="flex items-center gap-2">
              <Icon name={RESOLVED_ICON[resolvedTheme]} />
              <span className="hidden text-sm font-semibold sm:inline">
                {RESOLVED_LABEL[resolvedTheme]}
              </span>
            </span>
          </NeuButton>
        )}
        {!viewOnly && (
          <NeuButton
            variant="primary"
            className="flex h-9 shrink-0 items-center gap-1.5 px-2.5 text-sm sm:h-10 sm:px-4"
            onClick={onAddStep}
            aria-label="Add step"
          >
            <Icon name="plus" size={16} strokeWidth={2.4} />
            <span className="hidden sm:inline">Step</span>
          </NeuButton>
        )}
      </div>
    </header>
  );
}
