import { useMemo, type ReactNode } from "react";
import { EditorProvider } from "@/state/EditorContext";
import { MapStoreProvider } from "@/state/MapStoreContext";
import { ToastProvider } from "@/state/ToastContext";
import { LocalStorageAdapter } from "@/storage/localStorageAdapter";
import type { StorageAdapter } from "@/storage/StorageAdapter";

/** All context providers. Pass a different adapter to change where maps are saved. */
export function AppProviders({
  adapter,
  children,
}: {
  adapter?: StorageAdapter;
  children: ReactNode;
}) {
  const store = useMemo(() => adapter ?? new LocalStorageAdapter(), [adapter]);
  return (
    <ToastProvider>
      <MapStoreProvider adapter={store}>
        <EditorProvider>{children}</EditorProvider>
      </MapStoreProvider>
    </ToastProvider>
  );
}
