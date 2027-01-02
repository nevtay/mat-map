import { useRef, type ReactNode } from "react";
import { LONG_TOAST_MS } from "@/config/constants";
import { useInert } from "@/hooks/useInert";
import { ImportError, importPlanFile } from "@/lib/importPlan";
import { NeuButton } from "@/components/ui/NeuButton";
import { Icon } from "@/components/ui/Icon";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import { useToast } from "@/state/ToastContext";
import { StorageFullError } from "@/storage/StorageAdapter";
import { MapListItem } from "./MapListItem";

/** Left drawer listing every map, with create / rename / duplicate / delete. */
export function MapDrawer({
  onFocusName,
  tools,
}: {
  onFocusName: () => void;
  /** Extra controls pinned under the list; phones put top bar buttons here. */
  tools?: ReactNode;
}) {
  const store = useMapStore();
  const { drawerOpen, setDrawerOpen, select } = useEditor();
  const toast = useToast();
  const maps = [...store.maps].sort((a, b) => b.updatedAt - a.updatedAt);
  const close = () => setDrawerOpen(false);
  const asideRef = useInert<HTMLElement>(!drawerOpen);
  const fileRef = useRef<HTMLInputElement>(null);

  const importFile = async (file: File) => {
    const failed = (message: string) =>
      toast(message, { duration: LONG_TOAST_MS, tone: "error" });
    let imported;
    try {
      imported = await importPlanFile(file);
    } catch (e) {
      failed(
        e instanceof ImportError
          ? e.message
          : "Could not import that file. Export the plan again with Download JSON and try again.",
      );
      return;
    }
    try {
      await store.importMap(imported);
    } catch (e) {
      failed(
        e instanceof StorageFullError
          ? "There isn't enough room in this browser's storage for this plan. Delete old maps or large images, or use links instead of images in the plan, then try again."
          : "Could not save the imported plan. Try again.",
      );
      return;
    }
    select(null);
    close();
    toast(`Imported "${imported.name}"`, { tone: "success" });
  };

  return (
    <>
      {drawerOpen && (
        <div
          className="absolute inset-0 z-40 bg-black/20"
          onClick={close}
          data-testid="scrim"
        />
      )}
      <aside
        ref={asideRef}
        className="mm-slide absolute bottom-0 left-0 top-0 z-50 flex w-[320px] max-w-[88vw] flex-col bg-base shadow-nm-lg"
        style={{
          transform: drawerOpen ? "translateX(0)" : "translateX(-110%)",
          paddingLeft: "env(safe-area-inset-left, 0px)",
        }}
        aria-label="Your maps"
        aria-hidden={!drawerOpen}
      >
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <div>
            <p className="label">Library</p>
            <h2 className="display text-3xl font-extrabold uppercase">
              Your maps
            </h2>
          </div>
          <NeuButton
            className="h-9 w-9 rounded-xl"
            onClick={close}
            aria-label="Close maps"
          >
            <Icon name="close" size={16} />
          </NeuButton>
        </div>
        {!store.viewOnly && (
          <div className="px-5 pb-3">
            <NeuButton
              variant="primary"
              className="w-full py-2.5 text-sm"
              onClick={() => {
                store.createMap();
                select(null);
                close();
                onFocusName();
              }}
            >
              New map
            </NeuButton>
            <NeuButton
              variant="pill"
              className="mt-3 w-full rounded-2xl py-2.5 text-sm font-semibold text-ink2"
              onClick={() => {
                store.addExample();
                select(null);
                close();
              }}
            >
              Add example: Closed guard chain
            </NeuButton>
            <NeuButton
              variant="pill"
              className="mt-3 w-full rounded-2xl py-2.5 text-sm font-semibold text-ink2"
              onClick={() => fileRef.current?.click()}
            >
              Import plan
            </NeuButton>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              aria-label="Plan file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void importFile(file);
              }}
            />
          </div>
        )}
        <ul className="scroll-thin flex-1 space-y-3 overflow-y-auto px-5 pb-6 pt-2">
          {maps.map((m) => (
            <MapListItem
              key={m.id}
              map={m}
              current={m.id === store.map?.id}
              readOnly={store.viewOnly}
              onOpen={() => {
                store.openMap(m.id);
                select(null);
                close();
              }}
              onRename={() => {
                if (m.id !== store.map?.id) store.openMap(m.id);
                close();
                onFocusName();
              }}
              onDuplicate={() => {
                store.duplicateMap(m.id);
                toast("Duplicated", { tone: "success" });
              }}
              onDelete={() => {
                store.deleteMap(m.id);
                select(null);
                toast("Map deleted", { tone: "success" });
              }}
            />
          ))}
        </ul>
        {tools && (
          <div className="flex flex-wrap gap-3 px-5 pb-3 pt-2">{tools}</div>
        )}
        <p className="px-5 pb-5 text-[11px] text-ink3">
          {store.adapter.description}
        </p>
      </aside>
    </>
  );
}
