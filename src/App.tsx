import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { MindMapCanvas } from "@/components/canvas/MindMapCanvas";
import { MapDrawer } from "@/components/drawer/MapDrawer";
import { ClearMapModal } from "@/components/layout/ClearMapModal";
import { DeleteStepModal } from "@/components/layout/DeleteStepModal";
import { ExportPreview } from "@/components/layout/ExportPreview";
import { ExportingOverlay } from "@/components/layout/ExportingOverlay";
import { FloatingHistory } from "@/components/layout/FloatingHistory";
import { ShortcutsButton } from "@/components/layout/ShortcutsButton";
import { ShortcutsModal } from "@/components/layout/ShortcutsModal";
import { TopBar } from "@/components/layout/TopBar";
import { ViewModeButton } from "@/components/layout/ViewModeButton";
import { ZoomControls } from "@/components/layout/ZoomControls";
import { DetailsPanel } from "@/components/panel/DetailsPanel";
import { NeuButton } from "@/components/ui/NeuButton";
import { Icon } from "@/components/ui/Icon";
import { useInert } from "@/hooks/useInert";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useMapActions } from "@/hooks/useMapActions";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNodeSizes } from "@/hooks/useNodeSizes";
import { useStepClipboard } from "@/hooks/useStepClipboard";
import { useTheme } from "@/hooks/useTheme";
import { useViewport } from "@/hooks/useViewport";
import { downloadBlob } from "@/lib/download";
import { mapToJsonBlob } from "@/lib/exportJson";
import { ExportTooLargeError, renderMapToPng } from "@/lib/exportPng";
import { toFilename } from "@/lib/filename";
import { screenToWorld } from "@/lib/viewport";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import { useToast } from "@/state/ToastContext";

export function App() {
  const store = useMapStore();
  const editor = useEditor();
  const toast = useToast();
  const { theme, resolved, cycle } = useTheme();
  const sizes = useNodeSizes();
  const viewport = useViewport(store.map, sizes.sizeOf, store.apply);
  const { addStepNear, deleteStep, deleteConnection } = useMapActions();
  /** The download modal's content: the image, or why there isn't one. Null while the modal is closed. */
  const [exported, setExported] = useState<{
    blob: Blob | null;
    error?: string;
  } | null>(null);
  const [exporting, setExporting] = useState(false);
  // While exporting, the app under the overlay is inert so it can't drift from the image being made.
  const appRef = useInert<HTMLDivElement>(exporting);
  // Inert drops focus, so put it back afterwards. The download modal then returns focus there on close.
  const exportOpener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (exporting) return;
    exportOpener.current?.focus();
    exportOpener.current = null;
  }, [exporting]);
  // Below Tailwind's `md` breakpoint, where the top bar hides undo/redo.
  const isPhone = useMediaQuery("(max-width: 767px)");
  const [confirmClear, setConfirmClear] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [deleteStepId, setDeleteStepId] = useState<string | null>(null);

  const focusName = () =>
    requestAnimationFrame(() => {
      const el = document.getElementById("map-name") as HTMLInputElement | null;
      el?.focus();
      el?.select();
    });

  const addStep = useCallback(() => {
    const r = viewport.stageRef.current?.getBoundingClientRect();
    const centre = screenToWorld(viewport.vp, {
      x: (r?.width ?? 800) / 2,
      y: (r?.height ?? 600) / 2 + 30,
    });
    addStepNear(
      editor.selection?.type === "node" ? editor.selection.id : null,
      centre,
    );
  }, [viewport, addStepNear, editor.selection]);

  const exportImage = async () => {
    const map = store.map;
    if (exporting) return;
    if (!map?.nodes.length) {
      toast("Add a step before downloading.", { tone: "error" });
      return;
    }
    exportOpener.current = document.activeElement as HTMLElement | null;
    setExporting(true);
    try {
      // Let the loading overlay paint before the drawing work blocks the main thread.
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => setTimeout(resolve, 0)),
      );
      const blob = await renderMapToPng(map, sizes.sizeOf);
      // If the image can't be made, still open the modal so the JSON download stays reachable.
      setExported(
        blob
          ? { blob }
          : { blob: null, error: "This browser couldn't draw the image." },
      );
    } catch (e) {
      if (!(e instanceof ExportTooLargeError)) throw e;
      setExported({ blob: null, error: e.message });
    } finally {
      setExporting(false);
    }
  };

  const clearMap = () => {
    store.apply({ type: "clear" });
    editor.select(null);
    setConfirmClear(false);
    // On phones this was opened from the maps menu; close it so the empty mat shows.
    editor.setDrawerOpen(false);
    toast("Map cleared", { tone: "success" });
  };

  const clipboard = useStepClipboard(viewport, sizes.sizeOf);
  const { viewOnly } = store;

  const setViewMode = (on: boolean) => {
    store.setViewOnly(on);
    editor.setLinkFrom(null);
    editor.setConfirmDelete(null);
    toast(on ? "View mode enabled" : "Editing enabled");
  };

  useKeyboardShortcuts(
    {
      undo: store.undo,
      redo: store.redo,
      addStep: () => !viewOnly && addStep(),
      showShortcuts: () => setShowShortcuts(true),
      copy: clipboard.copy,
      paste: () => !viewOnly && clipboard.paste(),
      deleteSelection: () => {
        if (viewOnly) return;
        const s = editor.selection;
        // Undo can remove the selected item and leave it selected, so check it's still on the map.
        if (s?.type === "edge") {
          if (store.map?.edges.some((e) => e.id === s.id))
            deleteConnection(s.id);
        } else if (s?.type === "node") {
          if (store.map?.nodes.some((n) => n.id === s.id))
            setDeleteStepId(s.id);
        }
      },
      escape: () => {
        if (editor.linkFrom) editor.setLinkFrom(null);
        else {
          editor.select(null);
          editor.setDrawerOpen(false);
        }
      },
    },
    exporting,
  );

  if (!store.loaded) {
    return (
      <div className="grid h-full place-items-center">
        <p className="label">Loading your maps…</p>
      </div>
    );
  }

  const stepToDelete = deleteStepId
    ? store.map?.nodes.find((n) => n.id === deleteStepId)
    : undefined;

  return (
    <div className="relative h-full w-full overflow-hidden font-body text-ink">
      <div ref={appRef} className="h-full w-full">
        <MindMapCanvas viewport={viewport} sizes={sizes} onAddFirst={addStep} />
        <TopBar
          theme={theme}
          resolvedTheme={resolved}
          onCycleTheme={cycle}
          onOpenDrawer={() => editor.setDrawerOpen(true)}
          onAddStep={addStep}
          onExport={exportImage}
          onClearMap={() => setConfirmClear(true)}
          compact={isPhone}
        />
        <ZoomControls
          zoom={viewport.vp.k}
          onZoomIn={() => viewport.zoomBy(1.2)}
          onZoomOut={() => viewport.zoomBy(1 / 1.2)}
          onFit={viewport.fit}
        />
        <ShortcutsButton onClick={() => setShowShortcuts(true)} />
        <ViewModeButton
          viewOnly={viewOnly}
          onClick={() => setViewMode(!viewOnly)}
        />
        {isPhone && !viewOnly && (
          <FloatingHistory
            canUndo={store.canUndo}
            canRedo={store.canRedo}
            onUndo={store.undo}
            onRedo={store.redo}
          />
        )}
        <DetailsPanel />
        <MapDrawer
          onFocusName={focusName}
          tools={
            isPhone && (
              <>
                <NeuButton
                  variant="pill"
                  className="flex w-full items-center justify-center gap-2 py-2.5 text-sm font-semibold"
                  onClick={exportImage}
                  aria-label="Download as image"
                >
                  <Icon name="download" />
                  Download
                </NeuButton>
                <NeuButton
                  variant="pill"
                  className="flex flex-1 items-center justify-center gap-2 py-2.5 text-sm font-semibold"
                  onClick={cycle}
                  aria-label={`Theme: ${theme} (currently ${resolved}). Click to change`}
                >
                  <Icon name={resolved === "dark" ? "moon" : "sun"} />
                  Theme
                </NeuButton>
                {!viewOnly && (
                  <NeuButton
                    variant="pill-muted"
                    className="flex flex-1 items-center justify-center gap-2 py-2.5 text-sm font-semibold"
                    onClick={() => setConfirmClear(true)}
                    disabled={!store.map?.nodes.length}
                  >
                    <Icon name="trash" />
                    Clear map
                  </NeuButton>
                )}
              </>
            )
          }
        />
        {store.saveError && (
          <p
            role="alert"
            className="absolute right-4 top-24 z-30 max-w-xs rounded-2xl bg-base px-4 py-2 text-sm text-danger shadow-nm"
          >
            {store.saveError}
          </p>
        )}
      </div>
      {exported && store.map && (
        <ExportPreview
          blob={exported.blob}
          error={exported.error}
          name={store.map.name}
          onDownload={() =>
            store.map &&
            exported.blob &&
            downloadBlob(exported.blob, toFilename(store.map.name, "png"))
          }
          onDownloadJson={() =>
            store.map &&
            downloadBlob(
              mapToJsonBlob(store.map),
              toFilename(store.map.name, "json"),
            )
          }
          onClose={() => setExported(null)}
        />
      )}
      {exporting && <ExportingOverlay />}
      {showShortcuts && (
        <ShortcutsModal
          viewOnly={viewOnly}
          onClose={() => setShowShortcuts(false)}
        />
      )}
      {confirmClear && store.map && (
        <ClearMapModal
          name={store.map.name}
          onConfirm={clearMap}
          onClose={() => setConfirmClear(false)}
        />
      )}
      {stepToDelete && (
        <DeleteStepModal
          name={stepToDelete.title}
          onConfirm={() => {
            deleteStep(stepToDelete.id);
            setDeleteStepId(null);
          }}
          onClose={() => setDeleteStepId(null)}
        />
      )}
    </div>
  );
}
