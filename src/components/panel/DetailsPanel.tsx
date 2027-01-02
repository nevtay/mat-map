import { useInert } from "@/hooks/useInert";
import { useEditor } from "@/state/EditorContext";
import { useMapStore } from "@/state/MapStoreContext";
import { ConnectionEditor } from "./ConnectionEditor";
import { ConnectionView } from "./ConnectionView";
import { StepEditor } from "./StepEditor";
import { StepView } from "./StepView";

/** Right-hand panel (bottom sheet on phones) for the selected step or connection. */
export function DetailsPanel() {
  const { map, viewOnly } = useMapStore();
  const { selection, linkFrom } = useEditor();
  const step =
    selection?.type === "node"
      ? map?.nodes.find((n) => n.id === selection.id)
      : undefined;
  const connection =
    selection?.type === "edge"
      ? map?.edges.find((e) => e.id === selection.id)
      : undefined;
  const open = !!map && !!(step || connection) && !linkFrom;
  const asideRef = useInert<HTMLElement>(!open);

  return (
    <aside
      ref={asideRef}
      aria-label="Details"
      data-details
      aria-hidden={!open}
      className={`mm-slide absolute inset-x-0 bottom-0 z-40 flex max-h-[58%] flex-col rounded-t-[24px] md:rounded-t-[28px] bg-base md:inset-x-auto md:bottom-4 md:right-4 md:top-[92px] md:max-h-none md:w-[380px] md:rounded-[28px] ${
        open
          ? "translate-x-0 translate-y-0 shadow-nm-lg"
          : "translate-y-[110%] md:translate-x-[115%] md:translate-y-0"
      }`}
    >
      <div
        className="scroll-thin flex-1 overflow-y-auto px-4 pt-3 md:px-5 md:pt-5"
        style={{
          paddingBottom: "calc(24px + env(safe-area-inset-bottom, 0px))",
        }}
      >
        {map &&
          step &&
          (viewOnly ? (
            <StepView key={step.id} map={map} step={step} />
          ) : (
            <StepEditor key={step.id} map={map} step={step} />
          ))}
        {map &&
          connection &&
          (viewOnly ? (
            <ConnectionView
              key={connection.id}
              map={map}
              connection={connection}
            />
          ) : (
            <ConnectionEditor
              key={connection.id}
              map={map}
              connection={connection}
            />
          ))}
      </div>
    </aside>
  );
}
