import { useInert } from '@/hooks/useInert';
import { NeuButton } from '@/components/ui/NeuButton';
import { Icon } from '@/components/ui/Icon';
import { useEditor } from '@/state/EditorContext';
import { useMapStore } from '@/state/MapStoreContext';
import { useToast } from '@/state/ToastContext';
import { MapListItem } from './MapListItem';

/** Left drawer listing every map, with create / import / rename / duplicate / delete. */
export function MapDrawer({ onFocusName, onImport }: { onFocusName: () => void; onImport: () => void }) {
  const store = useMapStore();
  const { drawerOpen, setDrawerOpen, select } = useEditor();
  const toast = useToast();
  const maps = [...store.maps].sort((a, b) => b.updatedAt - a.updatedAt);
  const close = () => setDrawerOpen(false);
  const asideRef = useInert<HTMLElement>(!drawerOpen);

  return (
    <>
      {drawerOpen && <div className="absolute inset-0 z-40 bg-black/20" onClick={close} data-testid="scrim" />}
      <aside
        ref={asideRef}
        className="mm-slide absolute bottom-0 left-0 top-0 z-50 flex w-[320px] max-w-[88vw] flex-col bg-base shadow-nm-lg"
        style={{ transform: drawerOpen ? 'translateX(0)' : 'translateX(-110%)', paddingLeft: 'env(safe-area-inset-left, 0px)' }}
        aria-label="Your maps"
        aria-hidden={!drawerOpen}
      >
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <div>
            <p className="label">Library</p>
            <h2 className="display text-3xl font-extrabold uppercase">Your maps</h2>
          </div>
          <NeuButton className="h-9 w-9 rounded-xl" onClick={close} aria-label="Close maps">
            <Icon name="close" size={16} />
          </NeuButton>
        </div>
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
          <NeuButton variant="pill" className="mt-3 w-full rounded-2xl py-2.5 text-sm font-semibold text-ink2" onClick={onImport}>
            Import map
          </NeuButton>
        </div>
        <ul className="scroll-thin flex-1 space-y-3 overflow-y-auto px-5 pb-6 pt-2">
          {maps.map((m) => (
            <MapListItem
              key={m.id}
              map={m}
              current={m.id === store.map?.id}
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
                toast('Duplicated');
              }}
              onDelete={() => {
                store.deleteMap(m.id);
                select(null);
                toast('Map deleted');
              }}
            />
          ))}
        </ul>
        <p className="px-5 pb-5 text-[11px] text-ink3">{store.adapter.description}</p>
      </aside>
    </>
  );
}
