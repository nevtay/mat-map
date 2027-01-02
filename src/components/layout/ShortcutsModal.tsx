import { SHORTCUT_GROUPS } from "@/config/shortcuts";
import { Icon } from "@/components/ui/Icon";
import { NeuButton } from "@/components/ui/NeuButton";
import { Modal } from "./Modal";

/** Lists the keyboard shortcuts and mouse gestures. */
export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal label="Keyboard shortcuts" onClose={onClose}>
      <div className="max-h-full w-full max-w-sm overflow-y-auto rounded-[28px] bg-base p-5 shadow-nm-lg">
        <div className="flex items-center justify-between gap-3">
          <h2 className="display text-2xl font-extrabold uppercase">
            Keyboard Shortcuts
          </h2>
          <NeuButton
            className="h-9 w-9 shrink-0"
            onClick={onClose}
            aria-label="Close shortcuts"
          >
            <Icon name="close" />
          </NeuButton>
        </div>
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.title} className="mt-4">
            <h3 className="label">{group.title}</h3>
            <dl className="mt-2 space-y-2 text-sm">
              {group.items.map((item) => (
                <div
                  key={item.action}
                  className="flex items-center justify-between gap-4"
                >
                  <dt className="text-ink2">{item.action}</dt>
                  <dd className="rounded-lg px-2 py-1 text-right font-mono text-xs shadow-nm-in-sm">
                    {item.keys}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
