import type { Category, CategoryId } from "@/types";

// Add or reorder step types here. Each colour token lives in index.css.
export const CATEGORIES: Category[] = [
  { id: "position", name: "Position", color: "var(--c-position)" },
  { id: "guard", name: "Guard", color: "var(--c-guard)" },
  { id: "pass", name: "Guard pass", color: "var(--c-pass)" },
  { id: "sweep", name: "Sweep", color: "var(--c-sweep)" },
  { id: "sub", name: "Submission", color: "var(--c-sub)" },
  { id: "escape", name: "Escape", color: "var(--c-escape)" },
  { id: "takedown", name: "Takedown", color: "var(--c-takedown)" },
  { id: "transition", name: "Transition", color: "var(--c-transition)" },
];

const BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  Category
>;

export function getCategory(id: string): Category {
  return BY_ID[id as CategoryId] ?? BY_ID.position;
}
