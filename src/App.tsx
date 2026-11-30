import { useCallback, useState } from "react";
import { MindMapCanvas } from "@/components/canvas/MindMapCanvas";
import { ImportDialog } from "@/components/drawer/ImportDialog";
import { MapDrawer } from "@/components/drawer/MapDrawer";
import { AgentsModal } from "@/components/layout/AgentsModal";
import { ClearMapModal } from "@/components/layout/ClearMapModal";
import { ExportPreview } from "@/components/layout/ExportPreview";
import { TopBar } from "@/components/layout/TopBar";
import { ZoomControls } from "@/components/layout/ZoomControls";
import { DetailsPanel } from "@/components/panel/DetailsPanel";
import { useImportFromUrl } from "@/hooks/useImport";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useMapActions } from "@/hooks/useMapActions";
import { useNodeSizes } from "@/hooks/useNodeSizes";
import { useTheme } from "@/hooks/useTheme";
import { useViewport } from "@/hooks/useViewport";
import { downloadBlob } from "@/lib/download";
import { renderMapToPng } from "@/lib/exportPng";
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
  const { addStepNear, deleteConnection } = useMapActions();
  const [exported, setExported] = useState<Blob | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [agentsOpen, setAgentsOpen] = useState(false);
  const [importing, setImporting] = useState<{ text: string; errors: string[] } | null>(null);

  useImportFromUrl(
    useCallback((text: string, errors: string[]) => setImporting({ text, errors }), []),
  );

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
    if (!store.map?.nodes.length) {
      toast("Add a step before downloading.");
      return;
    }
    const blob = await renderMapToPng(store.map, sizes.sizeOf);
    if (!blob) {
      toast("Could not draw the image in this browser.");
      return;
    }
    downloadBlob(blob, toFilename(store.map.name, "png"));
    setExported(blob);
  };

  const clearMap = () => {
    store.apply({ type: "clear" });
    editor.select(null);
    setConfirmClear(false);
    toast("Map cleared");
  };

  useKeyboardShortcuts({
    undo: store.undo,
    redo: store.redo,
    addStep,
    deleteSelection: () => {
      const s = editor.selection;
      if (s?.type === "edge") deleteConnection(s.id);
      else if (s?.type === "node") editor.setConfirmDelete(s.id);
    },
    escape: () => {
      if (editor.linkFrom) editor.setLinkFrom(null);
      else {
        editor.select(null);
        editor.setDrawerOpen(false);
      }
    },
  });

  if (!store.loaded) {
    return (
      <div className="grid h-full place-items-center">
        <p className="label">Loading your maps…</p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden font-body text-ink">
      <MindMapCanvas viewport={viewport} sizes={sizes} onAddFirst={addStep} />
      <TopBar
        theme={theme}
        resolvedTheme={resolved}
        onCycleTheme={cycle}
        onOpenDrawer={() => editor.setDrawerOpen(true)}
        onAddStep={addStep}
        onExport={exportImage}
        onClearMap={() => setConfirmClear(true)}
        onOpenAgents={() => setAgentsOpen(true)}
      />
      <ZoomControls
        zoom={viewport.vp.k}
        onZoomIn={() => viewport.zoomBy(1.2)}
        onZoomOut={() => viewport.zoomBy(1 / 1.2)}
        onFit={viewport.fit}
      />
      <DetailsPanel />
      <MapDrawer
        onFocusName={focusName}
        onImport={() => setImporting({ text: "", errors: [] })}
      />
      {store.saveError && (
        <p
          role="alert"
          className="absolute right-4 top-24 z-30 max-w-xs rounded-2xl bg-base px-4 py-2 text-sm text-danger shadow-nm"
        >
          {store.saveError}
        </p>
      )}
      {exported && store.map && (
        <ExportPreview
          blob={exported}
          name={store.map.name}
          onDownload={() =>
            store.map &&
            downloadBlob(exported, toFilename(store.map.name, "png"))
          }
          onClose={() => setExported(null)}
        />
      )}
      {agentsOpen && <AgentsModal onClose={() => setAgentsOpen(false)} />}
      {importing && (
        <ImportDialog
          initialText={importing.text}
          initialErrors={importing.errors}
          onClose={() => setImporting(null)}
        />
      )}
      {confirmClear && store.map && (
        <ClearMapModal
          name={store.map.name}
          onConfirm={clearMap}
          onClose={() => setConfirmClear(false)}
        />
      )}
    </div>
  );
}
