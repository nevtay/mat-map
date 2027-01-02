import { CATEGORIES } from "@/config/categories";
import type { CategoryId } from "@/types";

export function CategoryPicker({
  value,
  onChange,
}: {
  value: CategoryId;
  onChange: (id: CategoryId) => void;
}) {
  return (
    <div
      className="flex flex-wrap gap-2"
      role="radiogroup"
      aria-label="Step type"
    >
      {CATEGORIES.map((c) => {
        const active = c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(c.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${active ? "text-accent shadow-nm-in-sm" : "text-ink2 shadow-nm-sm nm-press"}`}
          >
            <span
              className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
              style={{ background: c.color }}
            />
            {c.name}
          </button>
        );
      })}
    </div>
  );
}
